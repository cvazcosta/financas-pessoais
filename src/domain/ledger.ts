import type {
  Account,
  ExpenseBill,
  IncomeEntry,
  LedgerEvent,
  StewardshipEntry,
} from '../types/finance'
import { fromCents, toCents } from './money'

export interface LedgerSourceData {
  incomes: IncomeEntry[]
  expenses: ExpenseBill[]
  stewardshipEntries: StewardshipEntry[]
}

function compareEventsChronologically(
  a: Omit<LedgerEvent, 'balanceAfter'>,
  b: Omit<LedgerEvent, 'balanceAfter'>,
): number {
  if (a.date !== b.date) {
    return a.date.localeCompare(b.date)
  }
  if (a.type !== b.type) {
    // Entradas antes de saídas na mesma data para evitar falso saldo negativo intradiário.
    return a.type === 'inflow' ? -1 : 1
  }
  return a.id.localeCompare(b.id)
}

/**
 * Extrai e ordena cronologicamente todos os eventos de extrato de uma conta,
 * recalculando `balanceAfter` em centavos inteiros a partir do saldo inicial.
 */
export function buildAccountLedger(
  account: Account,
  data: LedgerSourceData,
): LedgerEvent[] {
  const rawEvents: Omit<LedgerEvent, 'balanceAfter'>[] = []

  for (const income of data.incomes) {
    if (income.accountId !== account.id) continue
    rawEvents.push({
      id: `income:${income.id}`,
      accountId: account.id,
      date: income.date,
      type: 'inflow',
      source: 'income',
      sourceId: income.id,
      description: income.description,
      amount: fromCents(toCents(income.amount)),
    })
  }

  for (const expense of data.expenses) {
    if (expense.status !== 'paid' || expense.accountId !== account.id) continue
    rawEvents.push({
      id: `expense:${expense.id}`,
      accountId: account.id,
      date: expense.paidAt ?? expense.dueDate,
      type: 'outflow',
      source: 'expense',
      sourceId: expense.id,
      description: expense.description,
      amount: fromCents(toCents(expense.amount)),
    })
  }

  for (const entry of data.stewardshipEntries) {
    if (entry.accountId !== account.id) continue
    rawEvents.push({
      id: `stewardship:${entry.id}`,
      accountId: account.id,
      date: entry.date,
      type: 'outflow',
      source: 'stewardship',
      sourceId: entry.id,
      description: entry.description,
      amount: fromCents(toCents(entry.amount)),
    })
  }

  rawEvents.sort(compareEventsChronologically)

  let runningCents = toCents(account.initialBalance)
  return rawEvents.map((event) => {
    const deltaCents =
      event.type === 'inflow' ? toCents(event.amount) : -toCents(event.amount)
    runningCents += deltaCents
    return {
      ...event,
      balanceAfter: fromCents(runningCents),
    }
  })
}

/**
 * Calcula o saldo atual de uma conta a partir do saldo inicial + movimentações aplicadas.
 */
export function calculateAccountBalance(
  account: Account,
  data: LedgerSourceData,
): number {
  const ledger = buildAccountLedger(account, data)
  if (ledger.length === 0) {
    return fromCents(toCents(account.initialBalance))
  }
  return ledger[ledger.length - 1].balanceAfter
}

/**
 * Retorna um mapa `accountId -> saldo atual` para todas as contas informadas.
 */
export function calculateAccountBalances(
  accounts: Account[],
  data: LedgerSourceData,
): Record<string, number> {
  const balances: Record<string, number> = {}
  for (const account of accounts) {
    balances[account.id] = calculateAccountBalance(account, data)
  }
  return balances
}

/**
 * Soma o dinheiro efetivo total considerando todas as contas e reservas.
 */
export function calculateTotalEffectiveCash(
  accounts: Account[],
  data: LedgerSourceData,
): number {
  const totalCents = accounts.reduce(
    (sum, account) => sum + toCents(calculateAccountBalance(account, data)),
    0,
  )
  return fromCents(totalCents)
}
