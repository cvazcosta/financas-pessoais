import type { CreditCard, InstallmentPurchase } from '../types/finance'
import { divideIntoInstallments, fromCents, toCents } from './money'

export interface GeneratedInstallment {
  id: string
  purchaseId: string
  cardId: string
  description: string
  category: string
  purchaseDate: string
  installmentNumber: number
  totalInstallments: number
  remainingInstallments: number
  /** Formato X/N (ex.: "3/12"). */
  label: string
  amount: number
  billingMonth: string
}

export interface MonthlyCardInvoice {
  cardId: string
  billingMonth: string
  totalAmount: number
  installments: GeneratedInstallment[]
}

/**
 * Soma `offset` meses a uma competência YYYY-MM.
 */
export function addMonths(yearMonth: string, offset: number): string {
  const [yearStr, monthStr] = yearMonth.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    return yearMonth
  }

  const totalMonths = year * 12 + (month - 1) + offset
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12) + 1
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}`
}

/**
 * Sugere o primeiro mês de fatura (YYYY-MM) com base na data da compra e no dia de fechamento.
 */
export function suggestFirstBillingMonth(
  purchaseDate: string,
  closingDay: number,
): string {
  const baseMonth = purchaseDate.slice(0, 7)
  const day = Number(purchaseDate.slice(8, 10))
  if (!Number.isInteger(day)) return baseMonth
  return day > closingDay ? addMonths(baseMonth, 1) : baseMonth
}

/**
 * Gera todas as parcelas (1..N) de uma compra à vista ou parcelada.
 */
export function generateInstallmentsForPurchase(
  purchase: InstallmentPurchase,
): GeneratedInstallment[] {
  const amounts = divideIntoInstallments(
    purchase.totalAmount,
    purchase.installmentsCount,
  )
  const totalCount = amounts.length

  return amounts.map((amount, index) => {
    const installmentNumber = index + 1
    return {
      id: `${purchase.id}:${installmentNumber}`,
      purchaseId: purchase.id,
      cardId: purchase.cardId,
      description: purchase.description,
      category: purchase.category,
      purchaseDate: purchase.purchaseDate,
      installmentNumber,
      totalInstallments: totalCount,
      remainingInstallments: totalCount - installmentNumber,
      label: `${installmentNumber}/${totalCount}`,
      amount,
      billingMonth: addMonths(purchase.firstBillingMonth, index),
    }
  })
}

/**
 * Gera todas as parcelas de uma lista de compras.
 */
export function generateAllInstallments(
  purchases: InstallmentPurchase[],
): GeneratedInstallment[] {
  return purchases.flatMap(generateInstallmentsForPurchase)
}

/**
 * Agrupa o valor da fatura de um cartão específico em um `billingMonth` (YYYY-MM).
 */
export function getCardInvoiceForMonth(
  cardId: string,
  purchases: InstallmentPurchase[],
  billingMonth: string,
): MonthlyCardInvoice {
  const installments = generateAllInstallments(
    purchases.filter((purchase) => purchase.cardId === cardId),
  ).filter((item) => item.billingMonth === billingMonth)

  const totalCents = installments.reduce(
    (sum, item) => sum + toCents(item.amount),
    0,
  )

  return {
    cardId,
    billingMonth,
    totalAmount: fromCents(totalCents),
    installments,
  }
}

/**
 * Agrupa as faturas de todos os cartões/crediários para um `billingMonth` (YYYY-MM).
 */
export function getMonthlyInvoicesByCard(
  cards: CreditCard[],
  purchases: InstallmentPurchase[],
  billingMonth: string,
): MonthlyCardInvoice[] {
  return cards.map((card) =>
    getCardInvoiceForMonth(card.id, purchases, billingMonth),
  )
}

/**
 * Soma o total de todas as faturas de cartões/crediários no `billingMonth` (regime de caixa).
 */
export function sumMonthlyCardInvoices(
  purchases: InstallmentPurchase[],
  billingMonth: string,
): number {
  const totalCents = generateAllInstallments(purchases)
    .filter((item) => item.billingMonth === billingMonth)
    .reduce((sum, item) => sum + toCents(item.amount), 0)

  return fromCents(totalCents)
}
