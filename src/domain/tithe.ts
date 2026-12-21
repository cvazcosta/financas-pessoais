import type { IncomeEntry, StewardshipEntry } from '../types/finance'
import { calculatePercentage, fromCents, toCents } from './money'

export interface TitheSummary {
  totalIncome: number
  titheableIncome: number
  expectedTithe: number
}

export interface StewardshipSummary {
  expectedTitheMonth: number
  paidTitheMonth: number
  offeringsMonth: number
  cumulativeExpectedTithe: number
  cumulativePaidTithe: number
  /** Saldo acumulado pendente de restituição (positivo = falta restituir; negativo = adiantamento). Ofertas não abatem este saldo. */
  carryoverToRestore: number
}

/**
 * Extrai o prefixo YYYY-MM de uma data ISO YYYY-MM-DD.
 */
export function getYearMonth(isoDate: string): string {
  return isoDate.slice(0, 7)
}

/**
 * Calcula 10% sobre uma base monetária em centavos inteiros.
 */
export function calculateTenPercent(amount: number): number {
  return calculatePercentage(amount, 10)
}

/**
 * Soma as entradas dizimáveis (isTitheable === true) de um mês específico (YYYY-MM).
 */
export function sumMonthlyTitheableIncome(
  incomes: IncomeEntry[],
  yearMonth: string,
): number {
  const totalCents = incomes.reduce((sum, entry) => {
    if (!entry.isTitheable) return sum
    if (getYearMonth(entry.date) !== yearMonth) return sum
    return sum + toCents(entry.amount)
  }, 0)

  return fromCents(totalCents)
}

/**
 * Soma todas as entradas dizimáveis no acumulado histórico.
 */
export function sumCumulativeTitheableIncome(incomes: IncomeEntry[]): number {
  const totalCents = incomes.reduce((sum, entry) => {
    if (!entry.isTitheable) return sum
    return sum + toCents(entry.amount)
  }, 0)

  return fromCents(totalCents)
}

/**
 * Calcula o resumo de entradas e dízimo esperado (10%) para um mês (YYYY-MM).
 */
export function calculateMonthlyTitheSummary(
  incomes: IncomeEntry[],
  yearMonth: string,
): TitheSummary {
  let totalCents = 0
  let titheableCents = 0

  for (const entry of incomes) {
    if (getYearMonth(entry.date) !== yearMonth) continue
    const cents = toCents(entry.amount)
    totalCents += cents
    if (entry.isTitheable) {
      titheableCents += cents
    }
  }

  const titheableIncome = fromCents(titheableCents)

  return {
    totalIncome: fromCents(totalCents),
    titheableIncome,
    expectedTithe: calculateTenPercent(titheableIncome),
  }
}

/**
 * Calcula o resumo acumulado histórico de entradas e dízimo esperado (10%).
 */
export function calculateCumulativeTitheSummary(
  incomes: IncomeEntry[],
): TitheSummary {
  let totalCents = 0
  let titheableCents = 0

  for (const entry of incomes) {
    const cents = toCents(entry.amount)
    totalCents += cents
    if (entry.isTitheable) {
      titheableCents += cents
    }
  }

  const titheableIncome = fromCents(titheableCents)

  return {
    totalIncome: fromCents(totalCents),
    titheableIncome,
    expectedTithe: calculateTenPercent(titheableIncome),
  }
}

/**
 * Calcula a fidelidade mensal e o saldo acumulado de restituição de dízimos.
 * Ofertas entram como registro próprio e NÃO abatem o dízimo esperado.
 */
export function calculateStewardshipSummary(
  incomes: IncomeEntry[],
  stewardshipEntries: StewardshipEntry[],
  yearMonth: string,
): StewardshipSummary {
  const expectedTitheMonth = calculateTenPercent(
    sumMonthlyTitheableIncome(incomes, yearMonth),
  )
  const cumulativeExpectedTithe = calculateTenPercent(
    sumCumulativeTitheableIncome(incomes),
  )

  let paidTitheMonthCents = 0
  let offeringsMonthCents = 0
  let cumulativePaidTitheCents = 0

  for (const entry of stewardshipEntries) {
    const inMonth = getYearMonth(entry.date) === yearMonth
    const cents = toCents(entry.amount)

    if (entry.type === 'tithe') {
      cumulativePaidTitheCents += cents
      if (inMonth) {
        paidTitheMonthCents += cents
      }
    } else if (entry.type === 'offering' && inMonth) {
      offeringsMonthCents += cents
    }
  }

  const carryoverCents =
    toCents(cumulativeExpectedTithe) - cumulativePaidTitheCents

  return {
    expectedTitheMonth,
    paidTitheMonth: fromCents(paidTitheMonthCents),
    offeringsMonth: fromCents(offeringsMonthCents),
    cumulativeExpectedTithe,
    cumulativePaidTithe: fromCents(cumulativePaidTitheCents),
    carryoverToRestore: fromCents(carryoverCents),
  }
}
