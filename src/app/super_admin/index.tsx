import { fcfa, GOLD, sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { DayCounts, SuperAdminStats } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { router, useFocusEffect } from 'expo-router';
import { ArrowDownToLine, ArrowUpFromLine, BarChart3, ChevronRight, History, Lock, Smartphone, Trophy } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LINKS = [
  { key: 'bookmakers', title: 'Gérer les bookmakers', sub: 'Activer, désactiver, saisir les identifiants', Icon: Trophy, to: '/super_admin/bookmakers' },
  { key: 'operators', title: 'Gérer les opérateurs', sub: 'Activer ou désactiver les moyens de paiement', Icon: Smartphone, to: '/super_admin/operators' },
  { key: 'stats', title: 'Statistiques', sub: 'Dépôts et retraits par jour', Icon: BarChart3, to: '/super_admin/stats' },
  { key: 'audit', title: 'Journal', sub: 'Qui a changé quoi, et quand', Icon: History, to: '/super_admin/audit' },
] as const;

export default function SuperAdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const ok = await superAdminService.isSuperAdmin();
      setAllowed(ok);
      if (ok) setStats(await superAdminService.getStats({ days: 1 }));
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (allowed === false) {
    return (
      <View style={sa.container}>
        <SaHeader title="Espace MatiStore" />
        <View style={s.denied}>
          <Lock color={Colors.textSecondary} size={28} />
          <Text style={sa.empty}>Cet espace est réservé au super administrateur.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={sa.container}>
      <SaHeader title="Espace MatiStore" sub="Super administrateur" />
      {allowed === null && !error ? (
        <ActivityIndicator color={Colors.primaryGreen} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primaryGreen} />}
        >
          {!!error && (
            <TouchableOpacity style={sa.warn} onPress={() => void load()} accessibilityRole="button">
              <Text style={sa.warnText}>{error}{'\n'}Touchez pour réessayer.</Text>
            </TouchableOpacity>
          )}

          {stats && (
            <>
              <Text style={sa.sectionTitle}>Aujourd’hui</Text>
              <TodayCard title="Dépôts" Icon={ArrowDownToLine} counts={stats.today.depot} />
              <TodayCard title="Retraits" Icon={ArrowUpFromLine} counts={stats.today.retrait} />
            </>
          )}

          <Text style={sa.sectionTitle}>Gérer</Text>
          {LINKS.map(({ key, title, sub, Icon, to }) => (
            <TouchableOpacity key={key} style={s.link} onPress={() => router.push(to as any)} accessibilityRole="button" accessibilityLabel={title}>
              <View style={s.linkIcon}><Icon color={GOLD} size={20} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.linkTitle}>{title}</Text>
                <Text style={sa.sub}>{sub}</Text>
              </View>
              <ChevronRight color={Colors.textSecondary} size={18} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function TodayCard({ title, Icon, counts }: { title: string; Icon: typeof ArrowDownToLine; counts: DayCounts }) {
  return (
    <TouchableOpacity style={sa.card} onPress={() => router.push('/super_admin/stats' as any)} accessibilityRole="button" accessibilityLabel={`${title} du jour`}>
      <View style={s.cardHead}>
        <Icon color={Colors.primaryGreen} size={18} />
        <Text style={sa.cardTitle}>{title}</Text>
        <Text style={s.total}>{counts.total} demande{counts.total > 1 ? 's' : ''}</Text>
      </View>
      <Text style={s.amount}>{fcfa(counts.montantValide)} <Text style={s.amountUnit}>FCFA validés</Text></Text>
      <View style={s.row}>
        <Pill value={counts.validees} label="validées" color={Colors.primaryGreen} />
        <Pill value={counts.enAttente} label="en attente" color={Colors.warning} />
        <Pill value={counts.rejetees} label="rejetées" color={Colors.error} />
      </View>
    </TouchableOpacity>
  );
}

function Pill({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={s.pill}>
      <Text style={[s.pillValue, { color }]}>{value}</Text>
      <Text style={s.pillLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  denied: { alignItems: 'center', marginTop: 60, gap: 4 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  total: { marginLeft: 'auto', color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  amount: { color: Colors.white, fontSize: 24, fontWeight: '900' },
  amountUnit: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, paddingVertical: 8, borderRadius: 12, backgroundColor: '#0A0A0A', alignItems: 'center' },
  pillValue: { fontSize: 18, fontWeight: '900' },
  pillLabel: { color: Colors.textSecondary, fontSize: 11 },
  link: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
    backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: 'rgba(255,201,77,0.18)',
  },
  linkIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,201,77,0.12)', alignItems: 'center', justifyContent: 'center' },
  linkTitle: { color: Colors.white, fontSize: 15, fontWeight: '800' },
});
