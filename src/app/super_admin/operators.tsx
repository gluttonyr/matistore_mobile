import { FlowControl, useChannelToggle } from '@/components/superAdmin/ChannelControls';
import { sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { ChannelSwitch } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SuperAdminOperatorsScreen() {
  const insets = useSafeAreaInsets();
  const [operators, setOperators] = useState<ChannelSwitch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setOperators((await superAdminService.getSwitches()).operateurs);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const { request, busy, modal } = useChannelToggle((target, flags) =>
    setOperators((list) => list?.map((o) => (o.code === target.code ? { ...o, ...flags } : o)) ?? list),
  );

  const off = operators?.filter((o) => !o.depot || !o.retrait).length ?? 0;

  return (
    <View style={sa.container}>
      <SaHeader
        title="Gérer les opérateurs"
        sub={operators ? (off ? `${off} avec une coupure en cours` : 'Tout est activé') : 'Moyens de paiement'}
      />
      {!operators && !error ? (
        <ActivityIndicator color={Colors.primaryGreen} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primaryGreen} />}
        >
          {!!error && (
            <TouchableOpacity style={sa.warn} onPress={() => void load()} accessibilityRole="button">
              <Text style={sa.warnText}>{error}{'\n'}Touchez pour réessayer.</Text>
            </TouchableOpacity>
          )}
          {operators?.length === 0 && <Text style={sa.empty}>Aucun opérateur pour le moment.</Text>}
          {operators?.map((o) => (
            <View key={o.code} style={sa.card}>
              <View style={s.head}>
                {o.imageUrl
                  ? <Image source={{ uri: resolveFileUrl('operateurs', o.imageUrl) }} style={s.logo} />
                  : <View style={s.logo} />}
                <View style={{ flex: 1 }}>
                  <Text style={s.name} numberOfLines={1}>{o.nom}</Text>
                  {!o.active && <Text style={s.hidden}>Masqué dans l’application par un admin</Text>}
                </View>
              </View>
              <FlowControl target={o} which="depot" on={o.depot} busy={busy} onRequest={request} />
              <FlowControl target={o} which="retrait" on={o.retrait} busy={busy} onRequest={request} />
            </View>
          ))}
        </ScrollView>
      )}
      {modal}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#1E1E1E' },
  name: { color: Colors.white, fontSize: 16, fontWeight: '800' },
  hidden: { color: Colors.warning, fontSize: 11, marginTop: 2 },
});
