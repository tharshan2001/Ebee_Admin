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
    id: raw.id,
    userId: raw.userId,
    userEmail: raw.userEmail,
    ipAddress: raw.ipAddress,
    createdByEmail: raw.createdByEmail,
    createdAt: raw.createdAt,
  }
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

  add: async (data: IpWhitelistRequest): Promise<IpWhitelistEntry> => {
    const response = await api.post('/ip-whitelist', data);
    return mapEntry(response.data.data);
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/ip-whitelist/${id}`);
  },
};
