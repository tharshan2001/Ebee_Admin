import api from './api';
import type { AxiosProgressEvent } from 'axios';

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

  sendOtp: async (): Promise<void> => {
    console.log('[backupService] sending OTP...')
    await api.post('/admin/db/send-otp');
    console.log('[backupService] OTP sent')
  },

  createBackup: async (otp: string): Promise<BackupRecord | null> => {
    console.log('[backupService] creating backup...')
    const response = await api.post<ApiResponse<BackupRecord>>(`/admin/db/backup?otp=${otp}`);
    console.log('[backupService] backup created:', response.data.data?.name)
    return response.data.data;
  },

  downloadBackup: async (filename: string, otp: string): Promise<Blob> => {
    console.log(`[backupService] downloading ${filename}...`)
    const response = await api.get(`/admin/db/backups/${filename}?otp=${otp}`, {
      responseType: 'blob',
    });
    console.log(`[backupService] downloaded ${filename} (${response.data.size} bytes)`)
    return response.data;
  },

  uploadBackup: async (file: File, otp: string, onProgress?: (e: AxiosProgressEvent) => void): Promise<UploadResult | null> => {
    console.log(`[backupService] uploading ${file.name}...`)
    const formData = new FormData();
    formData.append('file', file);
    formData.append('otp', otp);
    const response = await api.post<ApiResponse<UploadResult>>(
      '/admin/db/backups/upload',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress: onProgress }
    );
    console.log('[backupService] upload result:', response.data.data)
    return response.data.data;
  },

  restoreBackup: async (filename: string, otp: string): Promise<RestoreResult | null> => {
    console.log(`[backupService] restoring from ${filename}...`)
    const response = await api.post<ApiResponse<RestoreResult>>(
      `/admin/db/restore?filename=${filename}&otp=${otp}`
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
