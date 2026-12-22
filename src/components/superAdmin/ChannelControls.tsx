import { InfoModal } from '@/components/infomodal';
import { Colors } from '@/constants/colors';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { ChannelKind } from '@/data_api/models/superAdmin.types';
import { superAdminService } from '@/data_api/services/superAdminService';
import { ArrowDownToLine, ArrowUpFromLine, Power, PowerOff } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';

export type Flow = 'depot' | 'retrait';
type Flags = { depot: boolean; retrait: boolean };
type Target = { kind: ChannelKind; code: string; nom: string };
type Pending = Target & { which: Flow; on: boolean };

const WHAT: Record<Flow, { label: string; plural: string }> = {
  depot: { label: 'Dépôts', plural: 'dépôts' },
  retrait: { label: 'Retraits', plural: 'retraits' },
};

/**
 * Activer / désactiver les dépôts ou retraits d'un opérateur ou d'un bookmaker, toujours après
 * confirmation dans une fenêtre. `onChanged` reçoit l'état renvoyé par le serveur.
 */
export function useChannelToggle(onChanged: (target: Target, flags: Flags) => void) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const request = (target: Target, which: Flow, on: boolean) => setPending({ ...target, which, on });

  const apply = async (p: Pending) => {
    const id = busyId(p, p.which);
    setBusy(id);
    try {
      const flags = await superAdminService.setSwitch(p.kind, p.code, { [p.which]: p.on });
      onChanged(p, flags);
      Toast.show({
        type: 'success',
        text1: `${WHAT[p.which].label} ${p.on ? 'activés' : 'désactivés'}`,
        text2: p.nom,
      });
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Modification impossible', text2: getApiErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  const what = pending ? WHAT[pending.which].plural : '';
  const modal = (
    <InfoModal
      visible={!!pending}
      onClose={() => setPending(null)}
      type={pending?.on ? 'success' : 'error'}
      title={pending ? `${pending.on ? 'Activer' : 'Désactiver'} les ${what} ${pending.nom} ?` : ''}
      message={
        pending
          ? pending.on
            ? `Les clients pourront de nouveau faire des ${what} avec ${pending.nom}.`
            : `Les clients ne pourront plus faire de ${what} avec ${pending.nom} tant que vous ne les aurez pas réactivés.\n\nLes demandes déjà envoyées continuent d’être traitées.`
          : ''
      }
      confirmText={pending?.on ? 'Oui, activer' : 'Oui, désactiver'}
      secondaryText="Annuler"
      onConfirm={() => { if (pending) void apply(pending); }}
    />
  );

  return { request, busy, modal };
}

const busyId = (t: Target, which: Flow) => `${t.kind}:${t.code}:${which}`;

/** Une ligne "Dépôts" ou "Retraits" : état bien visible et un vrai bouton pour le changer. */
export function FlowControl({
  target, which, on, busy, onRequest,
}: {
  target: Target;
  which: Flow;
  on: boolean;
  busy: string | null;
  onRequest: (target: Target, which: Flow, on: boolean) => void;
}) {
  const Icon = which === 'depot' ? ArrowDownToLine : ArrowUpFromLine;
  const loading = busy === busyId(target, which);
  const color = on ? Colors.primaryGreen : Colors.error;

  return (
    <View style={[s.row, { borderColor: on ? 'rgba(125,255,42,0.22)' : 'rgba(255,68,68,0.3)' }]}>
      <View style={[s.icon, { backgroundColor: on ? 'rgba(125,255,42,0.12)' : 'rgba(255,68,68,0.12)' }]}>
        <Icon color={color} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{WHAT[which].label}</Text>
        <View style={s.stateRow}>
          <View style={[s.dot, { backgroundColor: color }]} />
          <Text style={[s.state, { color }]}>{on ? 'Activés' : 'Désactivés'}</Text>
        </View>
      </View>
      <TouchableOpacity
        style={[s.btn, on ? s.btnOff : s.btnOn, (busy !== null) && { opacity: 0.5 }]}
        onPress={() => onRequest(target, which, !on)}
        disabled={busy !== null}
        accessibilityRole="button"
        accessibilityLabel={`${on ? 'Désactiver' : 'Activer'} les ${WHAT[which].plural} ${target.nom}`}
      >
        {loading ? (
          <ActivityIndicator size="small" color={on ? Colors.error : '#050505'} />
        ) : (
          <>
            {on ? <PowerOff color={Colors.error} size={15} /> : <Power color="#050505" size={15} />}
            <Text style={[s.btnText, { color: on ? Colors.error : '#050505' }]}>{on ? 'Désactiver' : 'Activer'}</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: '#0A0A0A', borderWidth: 1 },
  icon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label: { color: Colors.white, fontSize: 15, fontWeight: '800' },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  state: { fontSize: 12, fontWeight: '700' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, minWidth: 116, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center' },
  btnOn: { backgroundColor: Colors.primaryGreen },
  btnOff: { backgroundColor: 'rgba(255,68,68,0.1)', borderWidth: 1, borderColor: 'rgba(255,68,68,0.45)' },
  btnText: { fontSize: 13, fontWeight: '800' },
});
