import api from './api';
import type { TripResponse } from './tripService';

export interface DashboardResponse {
  period: { start: string; end: string };
  summary: { totalRevenue: number; totalOrders: number; averageOrderValue: number; totalCommission: number };
  today: { ordersToday: number; ordersYesterday: number; deliveriesToday: number; deliveriesYesterday: number };
  previousPeriod: { totalRevenue: number; totalOrders: number; totalCommission: number };
  activeTrips: TripResponse[];
  activeTripsCount: number;
}

export interface SalesSummary {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  periodStart: string | null;
  periodEnd: string | null;
}

export interface SalesByAgent {
  agentId: string;
  agentCode: string;
  agentName: string;
  totalOrders: number;
  totalRevenue: number;
}

export interface SalesTrend {
  period: string;
  totalOrders: number;
  totalRevenue: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export const salesService = {
  getDashboard: async (startDate?: string, endDate?: string): Promise<DashboardResponse> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<DashboardResponse>>('/sales/dashboard', { params });
    return response.data.data!;
  },

  getSummary: async (startDate?: string, endDate?: string): Promise<SalesSummary> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<SalesSummary>>('/sales/summary', { params });
    return response.data.data!;
  },

  getByAgent: async (startDate?: string, endDate?: string): Promise<SalesByAgent[]> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<SalesByAgent[]>>('/sales/by-agent', { params });
    return response.data.data ?? [];
  },

  getDailyTrend: async (startDate?: string, endDate?: string): Promise<SalesTrend[]> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<SalesTrend[]>>('/sales/trend/daily', { params });
    return response.data.data ?? [];
  },

  getMonthlyTrend: async (startDate?: string, endDate?: string): Promise<SalesTrend[]> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<SalesTrend[]>>('/sales/trend/monthly', { params });
    return response.data.data ?? [];
  },

  getYearlyTrend: async (startDate?: string, endDate?: string): Promise<SalesTrend[]> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ApiResponse<SalesTrend[]>>('/sales/trend/yearly', { params });
    return response.data.data ?? [];
  },
};
