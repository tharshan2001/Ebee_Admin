import type { StockAdjustRequest } from '@/services/productService'

/** Optional batch details for a manual stock adjustment. Blank = leave to the server's default. */
export interface StockBatch { locationId: string; unitCost: string; lotNumber: string; expiryDate: string }

export const EMPTY_STOCK_BATCH: StockBatch = { locationId: '', unitCost: '', lotNumber: '', expiryDate: '' }

/** The fields to send: location always, cost and batch details only for stock coming in. */
export function stockBatchRequest(batch: StockBatch, incoming: boolean): Partial<StockAdjustRequest> {
  return {
    locationId: batch.locationId || undefined,
    ...(incoming
      ? {
          unitCost: batch.unitCost === '' ? undefined : Number(batch.unitCost),
          lotNumber: batch.lotNumber.trim() || undefined,
          expiryDate: batch.expiryDate || undefined,
        }
      : {}),
  }
}
