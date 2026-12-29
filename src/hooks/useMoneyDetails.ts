import { useCallback, useMemo, useState } from 'react'
import orderService, { type PaymentMethod } from '@/services/orderService'

/** NONE = a correction or an opening figure: no money moves. */
export type MoneyMethod = Exclude<PaymentMethod, 'CREDIT' | 'DISCOUNT'> | 'NONE'

export interface MoneyDetailsPayload {
  paymentMethod?: PaymentMethod
  chequeNumber?: string
  proofFileUrl?: string
  accountId?: string
}

/** How money was handed over: the method, plus the cheque number or slip that method needs, and the account. */
export function useMoneyDetails() {
  const [method, setMethodValue] = useState<MoneyMethod>('CASH')
  const [chequeNumber, setChequeNumber] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const [accountId, setAccountId] = useState('')

  const needsProof = method === 'BANK_TRANSFER' || method === 'CARD_PAYMENT'
  const needsCheque = method === 'CHEQUE'
  /** What is still missing, in words, or null when complete. */
  const missing = needsCheque && !chequeNumber.trim() ? 'Enter the cheque number'
    : needsProof && !proof ? 'Add the slip or receipt' : null

  const setMethod = useCallback((m: MoneyMethod) => { setMethodValue(m); setProof(null); setAccountId('') }, [])
  const reset = useCallback(() => { setMethod('CASH'); setChequeNumber('') }, [setMethod])

  return useMemo(() => ({
    method, setMethod, chequeNumber, setChequeNumber, proof, setProof, accountId, setAccountId,
    needsProof, needsCheque, missing, reset,
    /** Uploads the slip, if any, and returns the fields to send. */
    payload: async (): Promise<MoneyDetailsPayload> => method === 'NONE' ? {} : {
      paymentMethod: method,
      chequeNumber: needsCheque ? chequeNumber.trim() : undefined,
      proofFileUrl: needsProof && proof ? await orderService.uploadPaymentProof(proof) : undefined,
      accountId: accountId || undefined,
    },
  }), [method, setMethod, chequeNumber, proof, accountId, needsProof, needsCheque, missing, reset])
}

export type MoneyDetails = ReturnType<typeof useMoneyDetails>
