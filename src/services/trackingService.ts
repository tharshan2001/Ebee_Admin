import api from './api';
import type { DriverLocation } from '../types';

export const trackingService = {
  getActiveLocations: async (): Promise<DriverLocation[]> => {
    const response = await api.get<{
      success: boolean;
      message: string;
      data: DriverLocation[];
    }>('/admin/driver-locations/active');
    return response.data.data ?? [];
  },

  getDriverLocation: async (driverId: string): Promise<DriverLocation | null> => {
    const response = await api.get<{
      success: boolean;
      message: string;
      data: DriverLocation | null;
    }>(`/admin/driver-locations/${driverId}`);
    return response.data.data ?? null;
  },
};
