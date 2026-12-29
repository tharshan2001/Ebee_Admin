import api from './api'
import type { PageResponse } from '@/lib/pageResponse'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export type PaymentAccountType = 'CASH' | 'BANK' | 'CHEQUES_IN_HAND' | 'WALLET'
export interface PaymentAccount {
  id: string; name: string; type: PaymentAccountType; bankName: string | null
  accountNumber: string | null; active: boolean; balance: number
}
export interface PaymentAccountRequest {
  name: string; type: PaymentAccountType; bankName?: string | null; accountNumber?: string | null
  /** Only used when creating; use setOpeningBalance for an existing account. */
  openingBalance?: number; openingDate?: string; active?: boolean
}

export type AccountTxnType = 'OPENING' | 'CUSTOMER_RECEIPT' | 'CUSTOMER_REFUND' | 'SUPPLIER_PAYMENT' | 'EXPENSE'
  | 'COMMISSION_PAYOUT' | 'VAT_PAYMENT' | 'SUPPLIER_REFUND' | 'TRANSFER' | 'CHEQUE_DEPOSIT' | 'OWNER_DEPOSIT' | 'OWNER_WITHDRAWAL' | 'ADJUSTMENT'
export interface StatementLine {
  id: string; date: string; type: AccountTxnType; direction: 'IN' | 'OUT'; amount: number
  balanceAfter: number; referenceType: string | null; referenceId: string | null; description: string | null
}
export interface AccountStatement {
  accountId: string; accountName: string; from: string; to: string
  openingBalance: number; closingBalance: number; page: PageResponse<StatementLine>
}
export interface VatPaymentRequest { amount: number; accountId: string; reference?: string }
export interface MoneyMoveRequest { fromAccountId: string; toAccountId?: string; amount: number; date?: string; note?: string }

export interface BalanceSheet {
  asOf: string; cashAndBank: { name: string; amount: number }[]; totalCashAndBank: number
  customerReceivables: number; stockAtCost: number; agentClawbacksReceivable: number; supplierAdvances: number
  vatRefundable: number; totalAssets: number; supplierPayables: number; commissionPayable: number
  customerAdvances: number; customerCredits: number; vatPayable: number; totalLiabilities: number
  equity: number
  /** Stock moved after the date without a recorded cost, so the stock figure is an estimate. */
  stockValuedAtCurrentCost: boolean
  /** Equity worked out from the profit and the owner's money instead. Only given for today. */
  equityCheck?: { ownerMoney: number; openingBalances: number; profit: number; stockCorrections: number; expected: number; difference: number } | null
}
export interface CashFlowLine { label: string; amount: number }
export interface CashFlow {
  from: string; to: string; openingCash: number
  operating: CashFlowLine[]; netOperating: number
  financing: CashFlowLine[]; netFinancing: number
  other: CashFlowLine[]; netOther: number
  netChange: number; closingCash: number
}

/** Payment purposes that have a default account (payment methods and money flows). */
export const ACCOUNT_PURPOSES: { key: string; label: string }[] = [
  { key: 'CASH', label: 'Cash payments' },
  { key: 'COD', label: 'Cash on delivery' },
  { key: 'BANK_TRANSFER', label: 'Bank transfers' },
  { key: 'CARD_PAYMENT', label: 'Card payments' },
  { key: 'CHEQUE', label: 'Cheques received' },
  { key: 'REFUND', label: 'Customer refunds' },
  { key: 'EXPENSE', label: 'Expenses' },
  { key: 'COMMISSION_PAYOUT', label: 'Commission payouts' },
]

/** Bank and cash accounts, money moves between them, and the financial statements (/api/finance, ADMIN). */
export const financeService = {
  /** VAT paid to the tax authority from one of your accounts. It cannot exceed the VAT currently due. */
  async recordVatPayment(r: VatPaymentRequest): Promise<{ id: string; amount: number; vatDueAfter: number }> {
    const { data } = await api.post<ApiResponse<{ id: string; amount: number; vatDueAfter: number }>>('/finance/vat-payments', r)
    return data.data!
  },
  async listAccounts(asOf?: string): Promise<PaymentAccount[]> {
    const { data } = await api.get<ApiResponse<PaymentAccount[]>>('/finance/accounts', { params: asOf ? { asOf } : {} })
    return data.data ?? []
  },
  async createAccount(r: PaymentAccountRequest): Promise<PaymentAccount> {
    const { data } = await api.post<ApiResponse<PaymentAccount>>('/finance/accounts', r)
    return data.data!
  },
  async updateAccount(id: string, r: PaymentAccountRequest): Promise<PaymentAccount> {
    const { data } = await api.put<ApiResponse<PaymentAccount>>(`/finance/accounts/${id}`, r)
    return data.data!
  },
  /** Replaces the account's opening balance (0 removes it; negative = overdrawn). */
  async setOpeningBalance(id: string, amount: number, date?: string): Promise<PaymentAccount> {
    const { data } = await api.put<ApiResponse<PaymentAccount>>(`/finance/accounts/${id}/opening-balance`, { amount, date })
    return data.data!
  },
  async statement(id: string, from: string, to: string, page: number, size: number): Promise<AccountStatement> {
    const { data } = await api.get<ApiResponse<AccountStatement>>(`/finance/accounts/${id}/statement/page`, { params: { from, to, page, size } })
    return data.data!
  },
  async transfer(r: MoneyMoveRequest): Promise<void> { await api.post('/finance/transfers', r) },
  async depositCheques(r: MoneyMoveRequest): Promise<void> { await api.post('/finance/cheque-deposits', r) },
  async ownerDeposit(r: MoneyMoveRequest): Promise<void> { await api.post('/finance/owner-deposits', r) },
  async ownerWithdrawal(r: MoneyMoveRequest): Promise<void> { await api.post('/finance/owner-withdrawals', r) },
  async getDefaults(): Promise<Record<string, string>> {
    const { data } = await api.get<ApiResponse<Record<string, string>>>('/finance/account-defaults')
    return data.data ?? {}
  },
  async setDefault(purpose: string, accountId: string): Promise<Record<string, string>> {
    const { data } = await api.put<ApiResponse<Record<string, string>>>(`/finance/account-defaults/${purpose}`, null, { params: { accountId } })
    return data.data ?? {}
  },
  async balanceSheet(asOf?: string): Promise<BalanceSheet> {
    const { data } = await api.get<ApiResponse<BalanceSheet>>('/finance/balance-sheet', { params: asOf ? { asOf } : {} })
    return data.data!
  },
  async cashFlow(from: string, to: string): Promise<CashFlow> {
    const { data } = await api.get<ApiResponse<CashFlow>>('/finance/cash-flow', { params: { from, to } })
    return data.data!
  },
}
