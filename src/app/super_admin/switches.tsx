import { sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { ChannelSwitch, SwitchesList } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

type Which = 'depot' | 'retrait';

export default function SuperAdminSwitchesScreen() {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<SwitchesList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await superAdminService.getSwitches());
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const patch = (item: ChannelSwitch, change: Partial<Pick<ChannelSwitch, Which>>) =>
    setList((current) => {
      if (!current) return current;
      const key = item.kind === 'OPERATEUR' ? 'operateurs' : 'bookmakers';
      return { ...current, [key]: current[key].map((c) => (c.code === item.code ? { ...c, ...change } : c)) };
    });

  const save = async (item: ChannelSwitch, which: Which, on: boolean) => {
    const id = `${item.kind}:${item.code}:${which}`;
    setBusy(id);
    patch(item, { [which]: on });
    try {
      const flags = await superAdminService.setSwitch(item.kind, item.code, { [which]: on });
      patch(item, flags);
      Toast.show({
        type: 'success',
        text1: `${which === 'depot' ? 'Dépôts' : 'Retraits'} ${on ? 'activés' : 'désactivés'}`,
        text2: item.nom,
      });
    } catch (e) {
      patch(item, { [which]: !on });
      Toast.show({ type: 'error', text1: 'Modification impossible', text2: getApiErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  const toggle = (item: ChannelSwitch, which: Which, on: boolean) => {
    if (on) { void save(item, which, true); return; }
    const what = which === 'depot' ? 'dépôts' : 'retraits';
    Alert.alert(
      `Désactiver les ${what} ?`,
      `Les clients ne pourront plus faire de ${what} avec ${item.nom} tant que vous ne les aurez pas réactivés.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Désactiver', style: 'destructive', onPress: () => void save(item, which, false) },
      ],
    );
  };

  const section = (title: string, items: ChannelSwitch[], folder: string) => (
    <>
      <Text style={sa.sectionTitle}>{title}</Text>
      {items.length === 0 && <Text style={sa.sub}>Aucun pour le moment.</Text>}
      {items.map((item) => (
        <View key={`${item.kind}:${item.code}`} style={sa.card}>
          <View style={s.head}>
            {item.imageUrl
              ? <Image source={{ uri: resolveFileUrl(folder, item.imageUrl) }} style={sa.logo} />
              : <View style={sa.logo} />}
            <View style={{ flex: 1 }}>
              <Text style={s.name} numberOfLines={1}>{item.nom}</Text>
              {!item.active && <Text style={s.hidden}>Masqué dans l’application par un admin</Text>}
            </View>
          </View>
          {(['depot', 'retrait'] as const).map((which) => {
            const id = `${item.kind}:${item.code}:${which}`;
            const label = which === 'depot' ? 'Dépôts' : 'Retraits';
            return (
              <View key={which} style={s.switchRow}>
                <Text style={s.switchLabel}>{label}</Text>
                <Text style={[s.state, { color: item[which] ? Colors.primaryGreen : Colors.error }]}>
                  {item[which] ? 'Activés' : 'Désactivés'}
                </Text>
                {busy === id && <ActivityIndicator size="small" color={Colors.textSecondary} />}
                <Switch
                  value={item[which]}
                  onValueChange={(on) => toggle(item, which, on)}
                  disabled={busy !== null}
                  trackColor={{ false: '#333', true: Colors.primaryGreen }}
                  thumbColor="#050505"
                  accessibilityLabel={`${label} ${item.nom}`}
                />
              </View>
            );
          })}
        </View>
      ))}
    </>
  );

  return (
    <View style={sa.container}>
      <SaHeader title="Activer / désactiver" sub="Dépôts et retraits" />
      {!list && !error ? (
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
          {list && (
            <>
              <Text style={sa.sub}>
                Une demande déjà en cours n’est pas bloquée : le changement s’applique aux nouvelles demandes.
              </Text>
              {section('Moyens de paiement', list.operateurs, 'operateurs')}
              {section('Bookmakers', list.bookmakers, 'bookmakers')}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: Colors.white, fontSize: 15, fontWeight: '800' },
  hidden: { color: Colors.warning, fontSize: 11, marginTop: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  switchLabel: { color: Colors.white, fontSize: 14, fontWeight: '700' },
  state: { flex: 1, fontSize: 12, fontWeight: '700' },
});
