// Réponses des routes /super-admin du backend.

export type ChannelKind = 'OPERATEUR' | 'BOOKMAKER';

export interface ChannelSwitch {
  kind: ChannelKind;
  /** Nom de l'opérateur, ou code du bookmaker (ex: 1XBET). */
  code: string;
  nom: string;
  imageUrl: string | null;
  /** Visible dans l'application (géré par les admins). */
  active: boolean;
  depot: boolean;
  retrait: boolean;
}

export interface SwitchesList {
  operateurs: ChannelSwitch[];
  bookmakers: ChannelSwitch[];
}

export type SecretField = 'HASH' | 'CASHIER_PASS' | 'CASHDESK_ID' | 'API_BASE_URL';

/** D'où le serveur lit cet identifiant : saisi ici, encore dans le .env, valeur par défaut, ou nulle part. */
export type SecretSource = 'SUPER_ADMIN' | 'ENV' | 'DEFAUT' | 'AUCUN';

export interface CredentialField {
  field: SecretField;
  label: string;
  source: SecretSource;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface BookmakerCredentials {
  code: string;
  nom: string;
  imageUrl: string | null;
  fields: CredentialField[];
}

export interface CredentialsList {
  /** false : la clé de chiffrement n'est pas configurée sur le serveur, rien ne peut être enregistré. */
  keyConfigured: boolean;
  bookmakers: BookmakerCredentials[];
}

export interface AuditEntry {
  id: number;
  action: string;
  label: string;
  target: string | null;
  details: string | null;
  createdAt: string;
  adminName: string | null;
  adminEmail: string | null;
}

export interface DayCounts {
  total: number;
  montant: number;
  validees: number;
  montantValide: number;
  enAttente: number;
  rejetees: number;
}

export interface DayStats {
  date: string; // YYYY-MM-DD
  depot: DayCounts;
  retrait: DayCounts;
}

export interface SuperAdminStats {
  days: number;
  operateur: string | null;
  bookmaker: string | null;
  today: DayStats;
  periode: { depot: DayCounts; retrait: DayCounts };
  /** Du plus récent au plus ancien. */
  jours: DayStats[];
}
