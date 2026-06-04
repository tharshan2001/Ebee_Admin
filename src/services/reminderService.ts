import api from './api';
import type { Reminder, CreateReminderRequest, UpdateReminderRequest } from '@/types/reminder';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const reminderService = {
  getReminders: async (startDate: string, endDate: string): Promise<Reminder[]> => {
    const response = await api.get<ApiResponse<Reminder[]>>('/reminders', {
      params: { startDate, endDate },
    });
    return response.data.data ?? [];
  },

  getTodayReminders: async (): Promise<Reminder[]> => {
    const response = await api.get<ApiResponse<Reminder[]>>('/reminders/today');
    return response.data.data ?? [];
  },

  getReminder: async (id: string): Promise<Reminder> => {
    const response = await api.get<ApiResponse<Reminder>>(`/reminders/${id}`);
    return response.data.data!;
  },

  createReminder: async (data: CreateReminderRequest): Promise<Reminder> => {
    const response = await api.post<ApiResponse<Reminder>>('/reminders', data);
    return response.data.data!;
  },

  updateReminder: async (id: string, data: UpdateReminderRequest): Promise<Reminder> => {
    const response = await api.put<ApiResponse<Reminder>>(`/reminders/${id}`, data);
    return response.data.data!;
  },

  completeReminder: async (id: string): Promise<Reminder> => {
    const response = await api.patch<ApiResponse<Reminder>>(`/reminders/${id}/complete`);
    return response.data.data!;
  },

  deleteReminder: async (id: string): Promise<void> => {
    await api.delete(`/reminders/${id}`);
  },
};

export default reminderService;
