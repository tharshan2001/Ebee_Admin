import api from './api';

export interface IpWhitelistEntry {
  id: string;
  userId: string;
  userEmail: string;
  ipAddress: string;
  createdByEmail: string | null;
  createdAt: string;
}

export interface IpWhitelistRequest {
  userId: string;
  ipAddress: string;
}

export interface IpWhitelistConfig {
  superAdminIps: string[];
  configured: boolean;
}

function mapEntry(raw: Record<string, unknown>): IpWhitelistEntry {
  return {
    id: String(raw.id ?? ''),
    userId: String(raw.userId ?? ''),
    userEmail: String(raw.userEmail ?? ''),
    ipAddress: String(raw.ipAddress ?? ''),
    createdByEmail: raw.createdByEmail != null ? String(raw.createdByEmail) : null,
    createdAt: String(raw.createdAt ?? ''),
  }
}

export interface WhitelistStatus {
  enabled: boolean;
}

export const ipWhitelistService = {
  getAll: async (): Promise<IpWhitelistEntry[]> => {
    const response = await api.get('/ip-whitelist');
    return (response.data.data || []).map(mapEntry);
  },

  getConfig: async (): Promise<IpWhitelistConfig> => {
    const response = await api.get('/ip-whitelist/config');
    return response.data.data;
  },

  getStatus: async (): Promise<WhitelistStatus> => {
    const response = await api.get('/ip-whitelist/status');
    return response.data.data;
  },

  enable: async (): Promise<WhitelistStatus> => {
    const response = await api.put('/ip-whitelist/enable');
    return response.data.data;
  },

  disable: async (): Promise<WhitelistStatus> => {
    const response = await api.put('/ip-whitelist/disable');
    return response.data.data;
  },

  add: async (data: IpWhitelistRequest): Promise<IpWhitelistEntry> => {
    const response = await api.post('/ip-whitelist', data);
    return mapEntry(response.data.data);
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/ip-whitelist/${id}`);
  },
};
