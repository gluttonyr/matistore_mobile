import { InfoModal } from '@/components/infomodal';
import { dateTimeLabel, GOLD, sa } from '@/components/superAdmin/common';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { BookmakerCredentials, CredentialField, SecretField } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { AlertTriangle, CheckCircle2, CircleDashed, Eye, EyeOff, KeyRound, ShieldCheck, Wrench, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';

const PLACEHOLDER: Record<SecretField, string> = {
  CASHDESK_ID: 'Ex : 1234567',
  CASHIER_PASS: 'Mot de passe caisse',
};

/** Champs masqués pendant la saisie (avec le bouton œil pour vérifier ce qu'on tape). */
const HIDDEN: SecretField[] = ['CASHIER_PASS'];

/**
 * Seul ce que le super admin a saisi lui-même compte comme "Renseigné". Un identifiant encore dans
 * l'ancien .env est affiché "Non renseigné" (le serveur s'en sert quand même tant qu'il n'est pas remplacé).
 */
export const isFilled = (f: CredentialField) => f.source === 'SUPER_ADMIN';

export function credentialsSummary(fields: CredentialField[]) {
  const done = fields.filter(isFilled).length;
  return { done, total: fields.length, complete: done === fields.length };
}

export function CredentialsPanel({
  bookmaker, keyConfigured, onSaved,
}: {
  bookmaker: BookmakerCredentials;
  keyConfigured: boolean;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Partial<Record<SecretField, string>>>({});
  const [shown, setShown] = useState<Partial<Record<SecretField, boolean>>>({});
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  // Refus du bookmaker (ou bookmaker injoignable) : affiché dans le formulaire, les valeurs tapées restent pour corriger.
  const [error, setError] = useState<string | null>(null);

  const { done, total, complete } = credentialsSummary(bookmaker.fields);
  const filled = bookmaker.fields.filter((f) => values[f.field]?.trim());
  // Ce qui va écraser une valeur que le super admin avait déjà saisie : on le lui dit avant d'enregistrer.
  const replaced = filled.filter(isFilled);

  // Ce qui a été tapé ne reste pas en mémoire une fois le formulaire fermé.
  const close = () => { setOpen(false); setValues({}); setShown({}); setError(null); };

  const submit = () => {
    const cashdesk = values.CASHDESK_ID?.trim();
    if (cashdesk && !/^\d+$/.test(cashdesk)) {
      Toast.show({ type: 'error', text1: 'ID de caisse invalide', text2: 'Il ne doit contenir que des chiffres.' });
      return;
    }
    setConfirm(true);
  };

  const send = async () => {
    setSaving(true);
    setError(null);
    try {
      const clean: Partial<Record<SecretField, string>> = {};
      for (const f of filled) clean[f.field] = values[f.field]!.trim();
      await superAdminService.setCredentials(bookmaker.code, clean);
      close();
      Toast.show({ type: 'success', text1: 'Identifiants vérifiés et enregistrés', text2: `${bookmaker.nom} les a acceptés.` });
      onSaved();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={sa.card}>
      <View style={s.head}>
        <View style={s.headIcon}><KeyRound color={GOLD} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={sa.cardTitle}>Identifiants de l’API</Text>
          <Text style={[sa.sub, { color: complete ? Colors.primaryGreen : Colors.error }]}>
            {complete ? 'Tous renseignés' : `${done} sur ${total} renseigné${done > 1 ? 's' : ''}`}
          </Text>
        </View>
      </View>

      {!keyConfigured && (
        <View style={sa.warn}>
          <AlertTriangle color={Colors.warning} size={18} />
          <Text style={sa.warnText}>
            La clé de chiffrement n’est pas configurée sur le serveur : rien ne peut être enregistré pour l’instant.
            Prévenez l’équipe technique.
          </Text>
        </View>
      )}

      <View style={s.fieldRow}>
        <Wrench color={bookmaker.technicalReady ? Colors.primaryGreen : Colors.warning} size={18} />
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Configuration technique</Text>
          <Text style={s.fieldMeta}>
            {bookmaker.technicalReady ? 'Faite par l’équipe MatiStore' : 'À faire par l’équipe MatiStore avant les premiers dépôts'}
          </Text>
        </View>
        <View style={[s.badge, { backgroundColor: bookmaker.technicalReady ? 'rgba(125,255,42,0.12)' : 'rgba(255,165,0,0.12)' }]}>
          <Text style={[s.badgeText, { color: bookmaker.technicalReady ? Colors.primaryGreen : Colors.warning }]}>
            {bookmaker.technicalReady ? 'Prête' : 'En attente'}
          </Text>
        </View>
      </View>

      {bookmaker.fields.map((f) => {
        const ok = isFilled(f);
        return (
          <View key={f.field} style={s.fieldRow}>
            {ok ? <CheckCircle2 color={Colors.primaryGreen} size={18} /> : <CircleDashed color={Colors.error} size={18} />}
            <View style={{ flex: 1 }}>
              <Text style={s.fieldLabel}>{f.label}</Text>
              <Text style={s.fieldMeta}>
                {ok
                  ? `Le ${dateTimeLabel(f.updatedAt!)}${f.updatedBy ? ` · ${f.updatedBy}` : ''}`
                  : 'À saisir'}
              </Text>
            </View>
            <View style={[s.badge, { backgroundColor: ok ? 'rgba(125,255,42,0.12)' : 'rgba(255,68,68,0.12)' }]}>
              <Text style={[s.badgeText, { color: ok ? Colors.primaryGreen : Colors.error }]}>{ok ? 'Renseigné' : 'Non renseigné'}</Text>
            </View>
          </View>
        );
      })}

      {!open ? (
        <TouchableOpacity
          style={[s.btn, !keyConfigured && s.btnDisabled]}
          onPress={() => setOpen(true)}
          disabled={!keyConfigured}
          accessibilityRole="button"
          accessibilityLabel={`Saisir les identifiants de ${bookmaker.nom}`}
        >
          <KeyRound color="#050505" size={16} />
          <Text style={s.btnText}>{done === 0 ? 'Saisir les identifiants' : 'Modifier les identifiants'}</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ gap: 10, marginTop: 4 }}>
          <View style={s.info}>
            <ShieldCheck color={GOLD} size={16} />
            <Text style={s.infoText}>
              Chiffré, puis plus jamais affiché, même à vous. Remplissez seulement ce que vous voulez changer : un champ
              vide ne change rien.
            </Text>
          </View>
          {bookmaker.fields.map((f) => {
            const hidden = HIDDEN.includes(f.field) && !shown[f.field];
            return (
              <View key={f.field} style={{ gap: 6 }}>
                <Text style={s.inputLabel}>
                  {f.label}
                  {isFilled(f) && <Text style={s.already}>  · déjà renseigné, sera remplacé si vous tapez</Text>}
                </Text>
                <View style={s.inputWrap}>
                  <TextInput
                    style={s.input}
                    value={values[f.field] ?? ''}
                    onChangeText={(text) => { setError(null); setValues((v) => ({ ...v, [f.field]: text })); }}
                    placeholder={isFilled(f) ? 'Laisser vide pour ne pas changer' : PLACEHOLDER[f.field]}
                    placeholderTextColor="#5C5C5C"
                    secureTextEntry={hidden}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    keyboardType={f.field === 'CASHDESK_ID' ? 'number-pad' : 'default'}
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
          {!!error && (
            <View style={s.refused} accessibilityLiveRegion="polite">
              <XCircle color={Colors.error} size={18} />
              <Text style={s.refusedText}>{error}</Text>
            </View>
          )}
          {saving && (
            <Text style={sa.sub}>Vérification auprès de {bookmaker.nom}… Rien n’est enregistré tant qu’il n’a pas accepté.</Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={[s.btn, s.btnGhost, { flex: 1 }]} onPress={close} disabled={saving} accessibilityRole="button">
              <Text style={[s.btnText, { color: Colors.white }]}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btn, { flex: 1 }, (filled.length === 0 || saving) && s.btnDisabled]}
              onPress={submit}
              disabled={filled.length === 0 || saving}
              accessibilityRole="button"
            >
              {saving ? <ActivityIndicator color="#050505" /> : <Text style={s.btnText}>Vérifier et enregistrer</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      <InfoModal
        visible={confirm}
        onClose={() => setConfirm(false)}
        type="warning"
        title={replaced.length ? `Remplacer les identifiants de ${bookmaker.nom} ?` : `Enregistrer pour ${bookmaker.nom} ?`}
        message={confirmMessage(filled, replaced, bookmaker.nom)}
        confirmText={replaced.length ? 'Oui, remplacer' : 'Vérifier et enregistrer'}
        secondaryText="Vérifier encore"
        onConfirm={() => void send()}
      />
    </View>
  );
}

function confirmMessage(filled: CredentialField[], replaced: CredentialField[], nom: string): string {
  const parts: string[] = [];
  if (replaced.length) {
    const list = replaced
      .map((f) => `• ${f.label} : renseigné le ${dateTimeLabel(f.updatedAt!)}${f.updatedBy ? ` par ${f.updatedBy}` : ''}`)
      .join('\n');
    parts.push(
      `Des identifiants avaient déjà été renseignés :\n${list}\n\nIls seront remplacés par ce que vous venez de taper, `
        + 'et l’ancienne valeur ne pourra pas être récupérée.',
    );
  } else {
    parts.push(`${filled.map((f) => f.label).join(', ')}.`);
  }
  parts.push(`Ils seront d’abord vérifiés auprès de ${nom} : s’il les refuse, rien n’est enregistré.`);
  parts.push('Une fois enregistrés, ces identifiants ne pourront plus être affichés. Êtes-vous sûr de vouloir continuer ?');
  return parts.join('\n\n');
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: 'rgba(255,201,77,0.12)', alignItems: 'center', justifyContent: 'center' },
  info: {
    padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,201,77,0.08)', borderWidth: 1,
    borderColor: 'rgba(255,201,77,0.25)', flexDirection: 'row', gap: 8, alignItems: 'flex-start',
  },
  infoText: { flex: 1, color: '#F2DFAE', fontSize: 12, lineHeight: 17 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  fieldLabel: { color: Colors.white, fontSize: 13, fontWeight: '700' },
  fieldMeta: { color: '#777', fontSize: 11, marginTop: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  btn: {
    flexDirection: 'row', gap: 8, height: 46, borderRadius: 14, backgroundColor: Colors.primaryGreen,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.border },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#050505', fontSize: 14, fontWeight: '800' },
  refused: {
    padding: 12, borderRadius: 12, backgroundColor: 'rgba(255,68,68,0.1)', borderWidth: 1,
    borderColor: 'rgba(255,68,68,0.4)', flexDirection: 'row', gap: 10, alignItems: 'flex-start',
  },
  refusedText: { flex: 1, color: '#FFB3B3', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  inputLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  already: { color: Colors.warning, fontWeight: '600' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#0A0A0A' },
  input: { flex: 1, height: 46, paddingHorizontal: 12, color: Colors.white, fontSize: 14 },
  eye: { width: 44, height: 46, alignItems: 'center', justifyContent: 'center' },
});
