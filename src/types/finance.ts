export type AccountType = 'checking' | 'wallet' | 'savings' | 'reserve'

export interface Account {
  id: string
  name: string
  type: AccountType
  initialBalance: number
  createdAt: string
  updatedAt?: string
}

export interface IncomeEntry {
  id: string
  description: string
  amount: number
  /** Data da entrada no formato ISO YYYY-MM-DD (regime de caixa). */
  date: string
  category: string
  accountId: string
  /** Indica se a entrada compõe a base de 10% do dízimo. */
  isTitheable: boolean
  notes?: string
  createdAt: string
}

export type ExpenseStatus = 'pending' | 'paid'

export interface ExpenseBill {
  id: string
  description: string
  amount: number
  /** Data de vencimento no formato ISO YYYY-MM-DD. */
  dueDate: string
  category: string
  isHousehold: boolean
  status: ExpenseStatus
  /** Data efetiva de pagamento (ISO YYYY-MM-DD) usada no regime de caixa. */
  paidAt?: string
  /** Conta debitada quando status === 'paid'. */
  accountId?: string
  notes?: string
  createdAt: string
}

export type CreditInstrumentKind = 'credit_card' | 'store_credit'

export interface CreditCard {
  id: string
  name: string
  kind: CreditInstrumentKind
  closingDay: number
  dueDay: number
  defaultAccountId?: string
  limit?: number
  createdAt: string
}

export interface InstallmentPurchase {
  id: string
  cardId: string
  description: string
  totalAmount: number
  installmentsCount: number
  installmentAmount: number
  /** Data da compra no formato ISO YYYY-MM-DD. */
  purchaseDate: string
  /** Primeiro mês de competência da fatura no formato YYYY-MM (regime de caixa). */
  firstBillingMonth: string
  category: string
  paidInstallments?: number
  createdAt: string
}

export type StewardshipType = 'tithe' | 'offering'

export interface StewardshipEntry {
  id: string
  type: StewardshipType
  description: string
  amount: number
  /** Data da devolução no formato ISO YYYY-MM-DD. */
  date: string
  accountId: string
  /** Mês de referência opcional no formato YYYY-MM. */
  referenceMonth?: string
  notes?: string
  createdAt: string
}

export type LedgerEventType = 'inflow' | 'outflow'

export type LedgerEventSource =
  | 'income'
  | 'expense'
  | 'stewardship'
  | 'card_bill'
  | 'adjustment'

export interface LedgerEvent {
  id: string
  accountId: string
  /** Data efetiva do movimento no formato ISO YYYY-MM-DD. */
  date: string
  type: LedgerEventType
  source: LedgerEventSource
  sourceId: string
  description: string
  amount: number
  balanceAfter: number
}

export interface BackupPayload {
  schemaVersion: 1
  exportedAt: string
  accounts: Account[]
  incomes: IncomeEntry[]
  expenses: ExpenseBill[]
  creditCards: CreditCard[]
  installmentPurchases: InstallmentPurchase[]
  stewardshipEntries: StewardshipEntry[]
}
