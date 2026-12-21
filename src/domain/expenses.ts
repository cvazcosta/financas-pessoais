import type { ExpenseBill } from '../types/finance'
import { fromCents, toCents } from './money'
import { getYearMonth } from './tithe'

/**
 * Retorna a data efetiva de caixa de uma despesa paga.
 */
export function getExpenseCashDate(expense: ExpenseBill): string {
  return expense.paidAt ?? expense.dueDate
}

/**
 * Filtra despesas efetivamente pagas no mês de competência de caixa (YYYY-MM).
 */
export function getPaidExpensesForMonth(
  expenses: ExpenseBill[],
  yearMonth: string,
): ExpenseBill[] {
  return expenses
    .filter(
      (expense) =>
        expense.status === 'paid' &&
        getYearMonth(getExpenseCashDate(expense)) === yearMonth,
    )
    .sort((a, b) => getExpenseCashDate(b).localeCompare(getExpenseCashDate(a)))
}

/**
 * Soma o total de despesas pagas no mês em regime de caixa.
 */
export function sumMonthlyPaidExpenses(
  expenses: ExpenseBill[],
  yearMonth: string,
): number {
  const totalCents = getPaidExpensesForMonth(expenses, yearMonth).reduce(
    (sum, expense) => sum + toCents(expense.amount),
    0,
  )
  return fromCents(totalCents)
}

/**
 * Retorna todas as despesas pendentes ("a vencer"), ordenadas por vencimento.
 */
export function getPendingExpenses(expenses: ExpenseBill[]): ExpenseBill[] {
  return expenses
    .filter((expense) => expense.status === 'pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

/**
 * Soma o valor total das despesas pendentes.
 */
export function sumPendingExpenses(expenses: ExpenseBill[]): number {
  const totalCents = expenses.reduce((sum, expense) => {
    if (expense.status !== 'pending') return sum
    return sum + toCents(expense.amount)
  }, 0)
  return fromCents(totalCents)
}
