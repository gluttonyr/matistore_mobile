import { dateTimeLabel, GOLD, sa, SaHeader } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { BookmakerCredentials, CredentialsList, SecretField, SecretSource } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { useFocusEffect } from 'expo-router';
import { AlertTriangle, Eye, EyeOff, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

const SOURCE: Record<SecretSource, { label: string; color: string; bg: string }> = {
  SUPER_ADMIN: { label: 'Saisi par vous', color: Colors.primaryGreen, bg: 'rgba(125,255,42,0.12)' },
  ENV: { label: 'Ancien (.env)', color: Colors.warning, bg: 'rgba(255,165,0,0.12)' },
  DEFAUT: { label: 'Par défaut', color: '#9EC5FF', bg: 'rgba(158,197,255,0.12)' },
  AUCUN: { label: 'Manquant', color: Colors.error, bg: 'rgba(255,68,68,0.12)' },
};

const PLACEHOLDER: Record<SecretField, string> = {
  HASH: 'Hash fourni par le bookmaker',
  CASHIER_PASS: 'Mot de passe caisse',
  CASHDESK_ID: 'Ex : 1234567',
  API_BASE_URL: 'https://…',
};

/** Champs masqués pendant la saisie (avec le bouton œil pour vérifier ce qu'on tape). */
const HIDDEN: SecretField[] = ['HASH', 'CASHIER_PASS'];

export default function SuperAdminCredentialsScreen() {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<CredentialsList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await superAdminService.getCredentials());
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
      <SaHeader title="Identifiants des bookmakers" sub="Jamais réaffichés après l’enregistrement" />
      {!list && !error ? (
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

            {list && !list.keyConfigured && (
              <View style={sa.warn}>
                <AlertTriangle color={Colors.warning} size={18} />
                <Text style={sa.warnText}>
                  La clé de chiffrement n’est pas encore configurée sur le serveur. Rien ne peut être enregistré pour
                  l’instant : prévenez l’équipe technique.
                </Text>
              </View>
            )}

            {list && (
              <View style={s.info}>
                <ShieldCheck color={GOLD} size={18} />
                <Text style={s.infoText}>
                  Ce que vous saisissez ici est chiffré, puis plus jamais affiché, même à vous. Pour changer un identifiant,
                  saisissez simplement le nouveau. Un champ laissé vide ne change rien.{'\n\n'}
                  Conseil : changez d’abord votre mot de passe caisse chez le bookmaker, puis saisissez le nouveau ici.
                </Text>
              </View>
            )}

            {list?.bookmakers.map((b) => (
              <BookmakerCard
                key={b.code}
                bookmaker={b}
                canSave={list.keyConfigured}
                open={editing === b.code}
                onOpen={() => setEditing(editing === b.code ? null : b.code)}
                onSaved={() => { setEditing(null); void load(); }}
              />
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function BookmakerCard({
  bookmaker, canSave, open, onOpen, onSaved,
}: {
  bookmaker: BookmakerCredentials;
  canSave: boolean;
  open: boolean;
  onOpen: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Partial<Record<SecretField, string>>>({});
  const [shown, setShown] = useState<Partial<Record<SecretField, boolean>>>({});
  const [saving, setSaving] = useState(false);

  const missing = bookmaker.fields.filter((f) => f.source === 'AUCUN').length;
  const fromEnv = bookmaker.fields.filter((f) => f.source === 'ENV').length;
  const filled = bookmaker.fields.filter((f) => values[f.field]?.trim());

  // Ce qui a été tapé ne reste pas en mémoire quand le formulaire se ferme (Annuler, ou ouverture d'un autre bookmaker).
  useEffect(() => { if (!open) { setValues({}); setShown({}); } }, [open]);

  const close = onOpen;

  const submit = () => {
    const cashdesk = values.CASHDESK_ID?.trim();
    if (cashdesk && !/^\d+$/.test(cashdesk)) {
      Toast.show({ type: 'error', text1: 'ID de caisse invalide', text2: 'Il ne doit contenir que des chiffres.' });
      return;
    }
    const url = values.API_BASE_URL?.trim();
    if (url && !/^https:\/\/\S+$/i.test(url)) {
      Toast.show({ type: 'error', text1: 'Adresse invalide', text2: 'Elle doit commencer par https://' });
      return;
    }
    Alert.alert(
      `Enregistrer pour ${bookmaker.nom} ?`,
      `${filled.map((f) => f.label).join(', ')}.\n\nUne fois enregistrés, ces identifiants ne pourront plus être affichés. `
        + 'Vérifiez-les bien avant de confirmer.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Enregistrer', onPress: () => void send() },
      ],
    );
  };

  const send = async () => {
    setSaving(true);
    try {
      const clean: Partial<Record<SecretField, string>> = {};
      for (const f of filled) clean[f.field] = values[f.field]!.trim();
      await superAdminService.setCredentials(bookmaker.code, clean);
      setValues({});
      setShown({});
      Toast.show({ type: 'success', text1: 'Identifiants enregistrés', text2: bookmaker.nom });
      onSaved();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Enregistrement impossible', text2: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={sa.card}>
      <View style={s.head}>
        {bookmaker.imageUrl
          ? <Image source={{ uri: resolveFileUrl('bookmakers', bookmaker.imageUrl) }} style={sa.logo} />
          : <View style={sa.logo} />}
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{bookmaker.nom}</Text>
          <Text style={sa.sub}>
            {missing > 0
              ? `${missing} identifiant${missing > 1 ? 's' : ''} manquant${missing > 1 ? 's' : ''}`
              : fromEnv > 0
                ? `${fromEnv} encore dans l’ancien .env`
                : 'Complet'}
          </Text>
        </View>
      </View>

      {bookmaker.fields.map((f) => {
        const src = SOURCE[f.source];
        return (
          <View key={f.field} style={s.fieldRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.fieldLabel}>{f.label}</Text>
              {!!f.updatedAt && (
                <Text style={s.fieldMeta}>
                  {dateTimeLabel(f.updatedAt)}{f.updatedBy ? ` · ${f.updatedBy}` : ''}
                </Text>
              )}
            </View>
            <View style={[s.badge, { backgroundColor: src.bg }]}>
              <Text style={[s.badgeText, { color: src.color }]}>{src.label}</Text>
            </View>
          </View>
        );
      })}

      {!open ? (
        <TouchableOpacity
          style={[s.btn, !canSave && s.btnOff]}
          onPress={onOpen}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityLabel={`Saisir les identifiants de ${bookmaker.nom}`}
        >
          <Text style={s.btnText}>Saisir de nouveaux identifiants</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ gap: 10, marginTop: 4 }}>
          {bookmaker.fields.map((f) => {
            const hidden = HIDDEN.includes(f.field) && !shown[f.field];
            return (
              <View key={f.field} style={{ gap: 6 }}>
                <Text style={s.inputLabel}>{f.label}</Text>
                <View style={s.inputWrap}>
                  <TextInput
                    style={s.input}
                    value={values[f.field] ?? ''}
                    onChangeText={(text) => setValues((v) => ({ ...v, [f.field]: text }))}
                    placeholder={f.source === 'AUCUN' ? PLACEHOLDER[f.field] : 'Laisser vide pour ne pas changer'}
                    placeholderTextColor="#5C5C5C"
                    secureTextEntry={hidden}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    keyboardType={f.field === 'CASHDESK_ID' ? 'number-pad' : f.field === 'API_BASE_URL' ? 'url' : 'default'}
                    accessibilityLabel={f.label}
                  />
                  {HIDDEN.includes(f.field) && (
                    <TouchableOpacity
                      style={s.eye}
                      onPress={() => setShown((v) => ({ ...v, [f.field]: !v[f.field] }))}
                      accessibilityRole="button"
                      accessibilityLabel={hidden ? 'Afficher ce que je tape' : 'Masquer'}
                    >
                      {hidden ? <Eye color={Colors.textSecondary} size={18} /> : <EyeOff color={Colors.textSecondary} size={18} />}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={[s.btn, s.btnGhost, { flex: 1 }]} onPress={close} disabled={saving} accessibilityRole="button">
              <Text style={[s.btnText, { color: Colors.white }]}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btn, { flex: 1 }, (filled.length === 0 || saving) && s.btnOff]}
              onPress={submit}
              disabled={filled.length === 0 || saving}
              accessibilityRole="button"
            >
              {saving ? <ActivityIndicator color="#050505" /> : <Text style={s.btnText}>Enregistrer</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  info: {
    padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,201,77,0.08)', borderWidth: 1,
    borderColor: 'rgba(255,201,77,0.25)', flexDirection: 'row', gap: 10, alignItems: 'flex-start',
  },
  infoText: { flex: 1, color: '#F2DFAE', fontSize: 12, lineHeight: 17 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: Colors.white, fontSize: 15, fontWeight: '800' },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  fieldLabel: { color: Colors.white, fontSize: 13, fontWeight: '600' },
  fieldMeta: { color: '#777', fontSize: 11, marginTop: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  btn: { height: 46, borderRadius: 14, backgroundColor: Colors.primaryGreen, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.border },
  btnOff: { opacity: 0.4 },
  btnText: { color: '#050505', fontSize: 14, fontWeight: '800' },
  inputLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#0A0A0A' },
  input: { flex: 1, height: 46, paddingHorizontal: 12, color: Colors.white, fontSize: 14 },
  eye: { width: 44, height: 46, alignItems: 'center', justifyContent: 'center' },
});
