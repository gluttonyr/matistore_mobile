import { credentialsSummary } from '@/components/superAdmin/CredentialsPanel';
import { sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { BookmakerCredentials, ChannelSwitch } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Row = ChannelSwitch & { credentials?: BookmakerCredentials };

export default function SuperAdminBookmakersScreen() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [switches, credentials] = await Promise.all([superAdminService.getSwitches(), superAdminService.getCredentials()]);
      const byCode = new Map(credentials.bookmakers.map((b) => [b.code, b]));
      setRows(switches.bookmakers.map((b) => ({ ...b, credentials: byCode.get(b.code) })));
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
      <SaHeader title="Gérer les bookmakers" sub="Activation et identifiants" />
      {!rows && !error ? (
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
          {rows && <Text style={sa.sub}>Touchez un bookmaker pour l’activer, le désactiver ou saisir ses identifiants.</Text>}
          {rows?.length === 0 && <Text style={sa.empty}>Aucun bookmaker pour le moment.</Text>}
          {rows?.map((b) => {
            const creds = b.credentials ? credentialsSummary(b.credentials.fields) : null;
            return (
              <TouchableOpacity
                key={b.code}
                style={s.row}
                onPress={() => router.push({ pathname: '/super_admin/bookmaker/[code]', params: { code: b.code } } as any)}
                accessibilityRole="button"
                accessibilityLabel={`Gérer ${b.nom}`}
              >
                {b.imageUrl
                  ? <Image source={{ uri: resolveFileUrl('bookmakers', b.imageUrl) }} style={s.logo} />
                  : <View style={s.logo} />}
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={s.name} numberOfLines={1}>{b.nom}</Text>
                  <View style={s.tags}>
                    <Tag ok={b.depot} label={b.depot ? 'Dépôts activés' : 'Dépôts coupés'} />
                    <Tag ok={b.retrait} label={b.retrait ? 'Retraits activés' : 'Retraits coupés'} />
                    {creds && (
                      <Tag
                        ok={creds.complete}
                        label={creds.complete ? 'Identifiants OK' : `Identifiants ${creds.done}/${creds.total}`}
                      />
                    )}
                  </View>
                  {!b.active && <Text style={s.hidden}>Masqué dans l’application par un admin</Text>}
                </View>
                <ChevronRight color={Colors.textSecondary} size={20} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function Tag({ ok, label }: { ok: boolean; label: string }) {
  return (
    <View style={[s.tag, { backgroundColor: ok ? 'rgba(125,255,42,0.1)' : 'rgba(255,68,68,0.12)' }]}>
      <Text style={[s.tagText, { color: ok ? Colors.primaryGreen : Colors.error }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
    backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: Colors.border,
  },
  logo: { width: 48, height: 48, borderRadius: 13, backgroundColor: '#1E1E1E' },
  name: { color: Colors.white, fontSize: 16, fontWeight: '800' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: '800' },
  hidden: { color: Colors.warning, fontSize: 11 },
});
