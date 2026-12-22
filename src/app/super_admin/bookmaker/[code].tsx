import { FlowControl, useChannelToggle } from '@/components/superAdmin/ChannelControls';
import { CredentialsPanel } from '@/components/superAdmin/CredentialsPanel';
import { sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { BookmakerCredentials, ChannelSwitch } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SuperAdminBookmakerScreen() {
  const insets = useSafeAreaInsets();
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();
  const code = String(rawCode ?? '').toUpperCase();
  const [channel, setChannel] = useState<ChannelSwitch | null>(null);
  const [credentials, setCredentials] = useState<BookmakerCredentials | null>(null);
  const [keyConfigured, setKeyConfigured] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [switches, creds] = await Promise.all([superAdminService.getSwitches(), superAdminService.getCredentials()]);
      setChannel(switches.bookmakers.find((b) => b.code === code) ?? null);
      setCredentials(creds.bookmakers.find((b) => b.code === code) ?? null);
      setKeyConfigured(creds.keyConfigured);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoaded(true);
      setRefreshing(false);
    }
  }, [code]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const { request, busy, modal } = useChannelToggle((_, flags) => setChannel((c) => (c ? { ...c, ...flags } : c)));

  return (
    <View style={sa.container}>
      <SaHeader title={channel?.nom ?? 'Bookmaker'} sub="Gérer le bookmaker" />
      {!loaded ? (
        <ActivityIndicator color={Colors.primaryGreen} style={{ marginTop: 60 }} />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, gap: 12 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primaryGreen} />}
          >
            {!!error && (
              <TouchableOpacity style={sa.warn} onPress={() => void load()} accessibilityRole="button">
                <Text style={sa.warnText}>{error}{'\n'}Touchez pour réessayer.</Text>
              </TouchableOpacity>
            )}
            {!error && !channel && <Text style={sa.empty}>Ce bookmaker n’existe plus.</Text>}

            {channel && (
              <>
                <View style={s.hero}>
                  {channel.imageUrl
                    ? <Image source={{ uri: resolveFileUrl('bookmakers', channel.imageUrl) }} style={s.logo} />
                    : <View style={s.logo} />}
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{channel.nom}</Text>
                    <Text style={sa.sub}>Code : {channel.code}</Text>
                    {!channel.active && <Text style={s.hidden}>Masqué dans l’application par un admin</Text>}
                  </View>
                </View>

                <Text style={sa.sectionTitle}>Activation</Text>
                <FlowControl target={channel} which="depot" on={channel.depot} busy={busy} onRequest={request} />
                <FlowControl target={channel} which="retrait" on={channel.retrait} busy={busy} onRequest={request} />

                <Text style={sa.sectionTitle}>Identifiants</Text>
                {credentials
                  ? <CredentialsPanel bookmaker={credentials} keyConfigured={keyConfigured} onSaved={() => void load()} />
                  : <Text style={sa.sub}>Identifiants indisponibles pour le moment.</Text>}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
      {modal}
    </View>
  );
}

const s = StyleSheet.create({
  hero: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18,
    backgroundColor: Colors.secondaryBg, borderWidth: 1, borderColor: 'rgba(255,201,77,0.2)',
  },
  logo: { width: 56, height: 56, borderRadius: 15, backgroundColor: '#1E1E1E' },
  name: { color: Colors.white, fontSize: 20, fontWeight: '900' },
  hidden: { color: Colors.warning, fontSize: 11, marginTop: 2 },
});
