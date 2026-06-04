import api from './api';

export interface ProfileResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  role: string;
  profilePictureUrl: string | null;
  profilePictureName: string | null;
  loginAlertsEnabled: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface PhotoUploadResponse {
  profilePictureUrl: string;
  profilePictureName: string;
  profilePictureType: string;
}

export interface UpdateSettingsRequest {
  loginAlertsEnabled?: boolean;
}

export const profileService = {
  getProfile: async (): Promise<ProfileResponse> => {
    const response = await api.get('/profile');
    return response.data.data;
  },

  updateProfile: async (data: UpdateProfileRequest): Promise<ProfileResponse> => {
    const response = await api.put('/profile', data);
    return response.data.data;
  },

  uploadPhoto: async (file: File): Promise<PhotoUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.put('/profile/photo', formData);
    return response.data.data;
  },

  deletePhoto: async (): Promise<void> => {
    await api.delete('/profile/photo');
  },

  updateSettings: async (data: UpdateSettingsRequest): Promise<ProfileResponse> => {
    const response = await api.put('/profile/settings', data);
    return response.data.data;
  },
};
