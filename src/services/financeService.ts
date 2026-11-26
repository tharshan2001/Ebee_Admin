import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export type PaymentAccountType = 'CASH' | 'BANK' | 'CHEQUES_IN_HAND' | 'WALLET'
export interface PaymentAccount {
  id: string; name: string; type: PaymentAccountType; bankName: string | null
  accountNumber: string | null; active: boolean; balance: number
}

/** Bank and cash accounts (/api/finance). Payments can name the account the money went into / came from. */
export const financeService = {
  async listAccounts(): Promise<PaymentAccount[]> {
    const { data } = await api.get<ApiResponse<PaymentAccount[]>>('/finance/accounts')
    return data.data ?? []
  },
}
