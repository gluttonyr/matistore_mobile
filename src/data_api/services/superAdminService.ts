import api from '@/data_api/lib/api';
import type {
  AuditEntry,
  ChannelKind,
  CredentialsList,
  SecretField,
  SuperAdminStats,
  SwitchesList,
} from '@/data_api/models/superAdmin.types';

type ApiResponse<T> = { data: T; message?: string; status?: number };

export const superAdminService = {
  /** Ouvert à tout compte connecté : dit s'il faut afficher l'espace super admin. */
  isSuperAdmin: async (): Promise<boolean> => {
    const response = await api.get<ApiResponse<{ superAdmin: boolean }>>('/super-admin/me');
    return !!response.data?.superAdmin;
  },

  getStats: async (params: { days?: number; operateur?: string; bookmaker?: string } = {}): Promise<SuperAdminStats> => {
    const response = await api.get<ApiResponse<SuperAdminStats>>('/super-admin/stats', { params });
    return response.data;
  },

  getSwitches: async (): Promise<SwitchesList> => {
    const response = await api.get<ApiResponse<SwitchesList>>('/super-admin/switches');
    return response.data;
  },

  setSwitch: async (
    kind: ChannelKind,
    code: string,
    change: { depot?: boolean; retrait?: boolean },
  ): Promise<{ depot: boolean; retrait: boolean }> => {
    const response = await api.put<ApiResponse<{ depot: boolean; retrait: boolean }>>(
      `/super-admin/switches/${kind}/${encodeURIComponent(code)}`,
      change,
    );
    return response.data;
  },

  getCredentials: async (): Promise<CredentialsList> => {
    const response = await api.get<ApiResponse<CredentialsList>>('/super-admin/credentials');
    return response.data;
  },

  /** Seuls les champs remplis sont envoyés ; les valeurs ne sont jamais renvoyées par le serveur. */
  setCredentials: async (bookmaker: string, values: Partial<Record<SecretField, string>>): Promise<{ changed: SecretField[] }> => {
    const response = await api.put<ApiResponse<{ changed: SecretField[] }>>(
      `/super-admin/credentials/${encodeURIComponent(bookmaker)}`,
      values,
    );
    return response.data;
  },

  getAudit: async (limit = 100): Promise<AuditEntry[]> => {
    const response = await api.get<ApiResponse<AuditEntry[]>>('/super-admin/audit', { params: { limit } });
    return response.data;
  },
};
