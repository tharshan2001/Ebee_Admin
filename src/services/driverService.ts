import api from './api';
import type { Driver } from '../types';

export const driverService = {
  getAllDrivers: async (): Promise<Driver[]> => {
    const response = await api.get('/drivers');
    return response.data.data;
  },

  getDriverById: async (id: string): Promise<Driver> => {
    const response = await api.get(`/drivers/${id}`);
    return response.data.data;
  },

  getActiveDrivers: async (): Promise<Driver[]> => {
    const response = await api.get('/drivers/active');
    return response.data.data;
  },

  updateDriverStatus: async (id: string, status: Driver['status']): Promise<Driver> => {
    const response = await api.patch(`/drivers/${id}/status`, null, {
      params: { status },
    });
    return response.data.data;
  },

  updateDriverLocation: async (id: string, lat: number, lng: number): Promise<Driver> => {
    const response = await api.patch(`/drivers/${id}/location`, null, {
      params: { lat, lng },
    });
    return response.data.data;
  },
};
