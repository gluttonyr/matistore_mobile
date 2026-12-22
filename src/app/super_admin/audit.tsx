import { dateTimeLabel, GOLD, sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { AuditEntry } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { useFocusEffect } from 'expo-router';
import { KeyRound, ToggleRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SuperAdminAuditScreen() {
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setEntries(await superAdminService.getAudit(200));
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <View style={sa.container}>
      <SaHeader title="Journal" sub="Les 200 dernières actions" />
      {!entries && !error ? (
        <ActivityIndicator color={Colors.primaryGreen} style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={entries ?? []}
          keyExtractor={(e) => String(e.id)}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primaryGreen} />}
          ListHeaderComponent={error ? (
            <TouchableOpacity style={sa.warn} onPress={() => void load()} accessibilityRole="button">
              <Text style={sa.warnText}>{error}{'\n'}Touchez pour réessayer.</Text>
            </TouchableOpacity>
          ) : null}
          ListEmptyComponent={!error ? <Text style={sa.empty}>Aucune action pour le moment.</Text> : null}
          renderItem={({ item }) => {
            const Icon = item.action === 'CREDENTIALS' ? KeyRound : ToggleRight;
            return (
              <View style={s.row}>
                <View style={s.icon}><Icon color={GOLD} size={17} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.title}>{item.label}{item.target ? ` · ${item.target}` : ''}</Text>
                  {!!item.details && <Text style={s.details}>{item.details}</Text>}
                  <Text style={s.meta}>
                    {dateTimeLabel(item.createdAt)} · {item.adminName || item.adminEmail || 'Compte supprimé'}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 14, backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: Colors.border },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,201,77,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { color: Colors.white, fontSize: 14, fontWeight: '700' },
  details: { color: '#CFCFCF', fontSize: 13 },
  meta: { color: Colors.textSecondary, fontSize: 11 },
});
