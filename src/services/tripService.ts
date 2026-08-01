import api from './api';
import type { TripOrderMarker } from '../types';

export const tripService = {
  getTripOrderMarkers: async (tripId: string): Promise<TripOrderMarker[]> => {
    const response = await api.get<{
      success: boolean;
      message: string;
      data: TripOrderMarker[];
    }>(`/trips/${tripId}/order-markers`);
    return response.data.data ?? [];
  },

  getActiveTripOrderMarkers: async (driverId: string): Promise<TripOrderMarker[]> => {
    const response = await api.get<{
      success: boolean;
      message: string;
      data: TripOrderMarker[];
    }>(`/trips/driver/${driverId}/active/order-markers`);
    return response.data.data ?? [];
  },
};
