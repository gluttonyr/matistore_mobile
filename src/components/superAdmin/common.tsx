import { Colors } from '@/constants/colors';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 1 250 000 → "1 250 000" (FCFA). */
export const fcfa = (n: number) => Math.round(n).toLocaleString('fr-FR');

/** Montant court pour les petites cases : 1 250 000 → "1,3 M". */
export const fcfaShort = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`
    : n >= 10_000
      ? `${Math.round(n / 1000).toLocaleString('fr-FR')} k`
      : fcfa(n);

export const dayLabel = (date: string, long = false) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(
    'fr-FR',
    long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' },
  );

export const dateTimeLabel = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function SaHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[sa.header, { paddingTop: insets.top + 10 }]}>
      <TouchableOpacity style={sa.iconBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Retour">
        <ArrowLeft color={Colors.white} size={20} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={sa.title} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={sa.sub} numberOfLines={1}>{sub}</Text>}
      </View>
      {right}
    </View>
  );
}

export const GOLD = '#FFC94D';

export const sa = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.darkBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 6 },
  iconBtn: {
    width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: Colors.secondaryBg, alignItems: 'center', justifyContent: 'center',
  },
  title: { color: Colors.white, fontSize: 17, fontWeight: '800' },
  sub: { color: Colors.textSecondary, fontSize: 12 },
  empty: { color: Colors.textSecondary, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
  card: { padding: 14, borderRadius: 16, backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: Colors.border, gap: 10 },
  cardTitle: { color: Colors.white, fontSize: 14, fontWeight: '800' },
  sectionTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 6 },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#1E1E1E' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.secondaryBg, alignItems: 'center', justifyContent: 'center',
  },
  chipOn: { backgroundColor: Colors.primaryGreen, borderColor: Colors.primaryGreen },
  chipText: { color: Colors.white, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: '#050505' },
  warn: {
    padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,165,0,0.1)', borderWidth: 1,
    borderColor: 'rgba(255,165,0,0.35)', flexDirection: 'row', gap: 10, alignItems: 'flex-start',
  },
  warnText: { flex: 1, color: '#FFD08A', fontSize: 12, lineHeight: 17 },
});
