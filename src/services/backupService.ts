import api from './api';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface BackupInfo {
  name: string;
  size: number;
  lastModified: number;
}

export interface BackupRecord {
  name: string;
  size: number;
  path: string;
  verified: boolean;
}

export interface UploadResult {
  name: string;
  size: number;
  verified: boolean;
}

export interface RestoreResult {
  restoredFrom: string;
  preRestoreBackup: string;
}

export interface BackupAuditLogEntry {
  id: string;
  action: string;
  filename: string;
  detail: string | null;
  performedBy: string;
  createdAt: string;
}

export const backupService = {
  listBackups: async (): Promise<BackupInfo[]> => {
    console.log('[backupService] listing backups...')
    const response = await api.get<ApiResponse<BackupInfo[]>>('/admin/db/backups');
    const backups = response.data.data ?? []
    console.log(`[backupService] found ${backups.length} backup(s)`)
    return backups;
  },

  createBackup: async (): Promise<BackupRecord | null> => {
    console.log('[backupService] creating backup...')
    const response = await api.post<ApiResponse<BackupRecord>>('/admin/db/backup');
    console.log('[backupService] backup created:', response.data.data?.name)
    return response.data.data;
  },

  downloadBackup: async (filename: string): Promise<Blob> => {
    console.log(`[backupService] downloading ${filename}...`)
    const response = await api.get(`/admin/db/backups/${filename}`, {
      responseType: 'blob',
    });
    console.log(`[backupService] downloaded ${filename} (${response.data.size} bytes)`)
    return response.data;
  },

  uploadBackup: async (file: File): Promise<UploadResult | null> => {
    console.log(`[backupService] uploading ${file.name}...`)
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post<ApiResponse<UploadResult>>(
      '/admin/db/backups/upload',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    console.log('[backupService] upload result:', response.data.data)
    return response.data.data;
  },

  restoreBackup: async (filename: string): Promise<RestoreResult | null> => {
    console.log(`[backupService] restoring from ${filename}...`)
    const response = await api.post<ApiResponse<RestoreResult>>(
      `/admin/db/restore?filename=${filename}`
    );
    console.log('[backupService] restore result:', response.data.data)
    return response.data.data;
  },

  getAuditLogs: async (): Promise<BackupAuditLogEntry[]> => {
    console.log('[backupService] fetching audit logs...')
    const response = await api.get<ApiResponse<BackupAuditLogEntry[]>>('/admin/db/audit');
    const logs = response.data.data ?? []
    console.log(`[backupService] found ${logs.length} audit log(s)`)
    return logs;
  },
};

export default backupService;
