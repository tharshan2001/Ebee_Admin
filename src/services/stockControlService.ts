import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export interface ExpiringBatch {
  layerId: string; productId: string; productName: string; productItemCode: string
  locationId: string; locationName: string; lotNumber: string | null; expiryDate: string
  /** Negative = already expired. */
  daysLeft: number; remainingQuantity: number; unitCost: number; value: number
}
export interface WriteOffResult { batches: number; units: number; value: number; unitsKeptForReservations: number }
export interface LotSale {
  orderId: string; orderNumber: string; orderDate: string; customerId: string; customerName: string
  customerPhone: string | null; lotNumber: string; expiryDate: string | null; quantity: number; returnedQuantity: number
}
export interface ReconciliationRow {
  customerId: string; customerName: string; ledgerBalance: number; ordersOutstanding: number
  unlinkedEntries: number; expected: number; difference: number; storedOutstanding: number; legacyAdvanceEntries: number
}

/** Batch expiry, write-offs, batch recall and the customer balance check. */
export const stockControlService = {
  async expiring(days: number, locationId?: string): Promise<ExpiringBatch[]> {
    const { data } = await api.get<ApiResponse<ExpiringBatch[]>>('/inventory/expiring', { params: { days, locationId } })
    return data.data ?? []
  },
  /** Removes expired batches from stock (never below what open orders have reserved). */
  async writeOffExpired(locationId?: string): Promise<WriteOffResult> {
    const { data } = await api.post<ApiResponse<WriteOffResult>>('/inventory/expired/write-off', null, { params: { locationId } })
    return data.data!
  },
  /** Recall: which orders / customers got this batch. */
  async lotSales(productId: string, lotNumber: string): Promise<LotSale[]> {
    const { data } = await api.get<ApiResponse<LotSale[]>>(`/inventory/lots/${productId}/${encodeURIComponent(lotNumber)}/sales`)
    return data.data ?? []
  },
  async reconcileCustomers(mismatchesOnly: boolean): Promise<ReconciliationRow[]> {
    const { data } = await api.get<ApiResponse<ReconciliationRow[]>>('/accounting/reconciliation/customers', { params: { mismatchesOnly } })
    return data.data ?? []
  },
}
