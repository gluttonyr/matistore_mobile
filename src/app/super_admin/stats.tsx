import { dayLabel, fcfa, fcfaShort, sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { DayCounts, SuperAdminStats, SwitchesList } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PERIODS = [
  { days: 1, label: 'Aujourd’hui' },
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
] as const;

type Kind = 'depot' | 'retrait';
type Filter = { type: 'all' } | { type: 'operateur' | 'bookmaker'; code: string; nom: string };

/** Au-delà, le graphique devient illisible : on garde seulement la liste. */
const MAX_BARS = 31;

export default function SuperAdminStatsScreen() {
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<number>(7);
  const [kind, setKind] = useState<Kind>('depot');
  const [filter, setFilter] = useState<Filter>({ type: 'all' });
  const [channels, setChannels] = useState<SwitchesList | null>(null);
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await superAdminService.getStats({
        days,
        ...(filter.type === 'operateur' ? { operateur: filter.code } : {}),
        ...(filter.type === 'bookmaker' ? { bookmaker: filter.code } : {}),
      });
      // Une réponse plus ancienne (changement de filtre rapide) ne doit pas écraser la dernière.
      if (id !== requestId.current) return;
      setStats(data);
      setError(null);
    } catch (e) {
      if (id === requestId.current) setError(getApiErrorMessage(e));
    } finally {
      if (id === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, [days, filter]);

  useEffect(() => { setLoading(true); void load(); }, [load]);
  useFocusEffect(useCallback(() => {
    superAdminService.getSwitches().then(setChannels).catch(() => {});
  }, []));

  const counts: DayCounts | undefined = stats?.periode[kind];
  const jours = stats?.jours ?? [];
  const bars = days > 1 && jours.length <= MAX_BARS ? [...jours].reverse() : [];
  const max = Math.max(1, ...bars.map((d) => d[kind].montantValide));
  const kindLabel = kind === 'depot' ? 'Dépôts' : 'Retraits';
  const filterLabel = filter.type === 'all' ? 'Tous les moyens et bookmakers' : filter.nom;

  return (
    <View style={sa.container}>
      <SaHeader title="Statistiques" sub={filterLabel} />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primaryGreen} />}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={sa.chipRow}>
          {PERIODS.map((p) => (
            <Chip key={p.days} label={p.label} on={days === p.days} onPress={() => setDays(p.days)} />
          ))}
        </ScrollView>

        <View style={s.segment}>
          {(['depot', 'retrait'] as const).map((k) => (
            <TouchableOpacity
              key={k}
              style={[s.segBtn, kind === k && s.segBtnOn]}
              onPress={() => setKind(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: kind === k }}
            >
              <Text style={[s.segText, kind === k && s.segTextOn]}>{k === 'depot' ? 'Dépôts' : 'Retraits'}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={sa.chipRow}>
          <Chip label="Tout" on={filter.type === 'all'} onPress={() => setFilter({ type: 'all' })} />
          {channels?.operateurs.map((o) => (
            <Chip
              key={`op-${o.code}`}
              label={o.nom}
              on={filter.type === 'operateur' && filter.code === o.code}
              onPress={() => setFilter({ type: 'operateur', code: o.code, nom: o.nom })}
            />
          ))}
          {channels?.bookmakers.map((b) => (
            <Chip
              key={`bk-${b.code}`}
              label={b.nom}
              on={filter.type === 'bookmaker' && filter.code === b.code}
              onPress={() => setFilter({ type: 'bookmaker', code: b.code, nom: b.nom })}
            />
          ))}
        </ScrollView>

        {!!error && (
          <TouchableOpacity style={sa.warn} onPress={() => { setLoading(true); void load(); }} accessibilityRole="button">
            <Text style={sa.warnText}>{error}{'\n'}Touchez pour réessayer.</Text>
          </TouchableOpacity>
        )}

        {loading && !stats ? (
          <ActivityIndicator color={Colors.primaryGreen} style={{ marginTop: 40 }} />
        ) : counts ? (
          <View style={{ gap: 14, opacity: loading ? 0.5 : 1 }}>
            <View style={sa.card}>
              <Text style={sa.sub}>{kindLabel} validés · {PERIODS.find((p) => p.days === days)?.label.toLowerCase()}</Text>
              <Text style={s.big}>{fcfa(counts.montantValide)} <Text style={s.unit}>FCFA</Text></Text>
              <Text style={sa.sub}>sur {fcfa(counts.montant)} FCFA demandés en {counts.total} demande{counts.total > 1 ? 's' : ''}</Text>
            </View>

            <View style={s.grid}>
              <Kpi value={counts.validees} label="Validées" color={Colors.primaryGreen} />
              <Kpi value={counts.enAttente} label="En attente" color={Colors.warning} />
              <Kpi value={counts.rejetees} label="Rejetées ou annulées" color={Colors.error} />
              <Kpi
                value={counts.total ? `${Math.round((counts.validees / counts.total) * 100)} %` : '—'}
                label="Taux de validation"
                color={Colors.white}
              />
            </View>

            {bars.length > 0 && (
              <View style={sa.card}>
                <Text style={sa.cardTitle}>Montant validé par jour</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={[s.chart, { minWidth: bars.length * 34 }]}>
                    {bars.map((d) => (
                      <View key={d.date} style={s.barCol}>
                        <Text style={s.barValue}>{d[kind].montantValide ? fcfaShort(d[kind].montantValide) : ''}</Text>
                        <View style={[s.bar, { height: Math.max(3, Math.round((d[kind].montantValide / max) * 80)) }]} />
                        <Text style={s.barDay}>{new Date(`${d.date}T12:00:00`).getDate()}</Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            <View style={sa.card}>
              <View>
                <Text style={sa.cardTitle}>Jour par jour</Text>
                <Text style={sa.sub}>À droite : montant validé en FCFA</Text>
              </View>
              {jours.map((d) => {
                const c = d[kind];
                return (
                  <View key={d.date} style={s.dayRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.dayName}>{dayLabel(d.date)}</Text>
                      <Text style={sa.sub}>
                        {c.total} demande{c.total > 1 ? 's' : ''} · <Text style={{ color: Colors.primaryGreen }}>{c.validees} ✓</Text>
                        {' · '}<Text style={{ color: Colors.warning }}>{c.enAttente} en attente</Text>
                        {' · '}<Text style={{ color: Colors.error }}>{c.rejetees} ✕</Text>
                      </Text>
                    </View>
                    <Text style={s.dayAmount}>{fcfaShort(c.montantValide)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[sa.chip, on && sa.chipOn]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[sa.chipText, on && sa.chipTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Kpi({ value, label, color }: { value: number | string; label: string; color: string }) {
  return (
    <View style={s.kpi}>
      <Text style={[s.kpiValue, { color }]}>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: Colors.border },
  segBtn: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: '#242424' },
  segText: { color: Colors.textSecondary, fontSize: 14, fontWeight: '700' },
  segTextOn: { color: Colors.white },
  big: { color: Colors.white, fontSize: 28, fontWeight: '900' },
  unit: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpi: { width: '48.5%', padding: 12, borderRadius: 14, backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: Colors.border, gap: 2 },
  kpiValue: { fontSize: 22, fontWeight: '900' },
  kpiLabel: { color: Colors.textSecondary, fontSize: 11 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 120 },
  barCol: { width: 28, alignItems: 'center', gap: 4 },
  barValue: { color: '#BDBDBD', fontSize: 9 },
  bar: { width: '100%', borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: 'rgba(125,255,42,0.55)' },
  barDay: { color: '#8A8A8A', fontSize: 10 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.04)' },
  dayName: { color: Colors.white, fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
  dayAmount: { color: Colors.primaryGreen, fontSize: 15, fontWeight: '900' },
});
