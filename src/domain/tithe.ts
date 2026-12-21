import type { IncomeEntry } from '../types/finance'

export interface TitheSummary {
  totalIncome: number
  titheableIncome: number
  expectedTithe: number
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Extrai o prefixo YYYY-MM de uma data ISO YYYY-MM-DD.
 */
export function getYearMonth(isoDate: string): string {
  return isoDate.slice(0, 7)
}

/**
 * Calcula 10% sobre uma base monetária com arredondamento de centavos.
 */
export function calculateTenPercent(amount: number): number {
  return roundCurrency(amount * 0.1)
}

/**
 * Soma as entradas dizimáveis (isTitheable === true) de um mês específico (YYYY-MM).
 */
export function sumMonthlyTitheableIncome(
  incomes: IncomeEntry[],
  yearMonth: string,
): number {
  const total = incomes.reduce((sum, entry) => {
    if (!entry.isTitheable) return sum
    if (getYearMonth(entry.date) !== yearMonth) return sum
    return sum + entry.amount
  }, 0)

  return roundCurrency(total)
}

/**
 * Soma todas as entradas dizimáveis no acumulado histórico.
 */
export function sumCumulativeTitheableIncome(incomes: IncomeEntry[]): number {
  const total = incomes.reduce((sum, entry) => {
    if (!entry.isTitheable) return sum
    return sum + entry.amount
  }, 0)

  return roundCurrency(total)
}

/**
 * Calcula o resumo de entradas e dízimo esperado (10%) para um mês (YYYY-MM).
 */
export function calculateMonthlyTitheSummary(
  incomes: IncomeEntry[],
  yearMonth: string,
): TitheSummary {
  let totalIncome = 0
  let titheableIncome = 0

  for (const entry of incomes) {
    if (getYearMonth(entry.date) !== yearMonth) continue
    totalIncome += entry.amount
    if (entry.isTitheable) {
      titheableIncome += entry.amount
    }
  }

  const roundedTotal = roundCurrency(totalIncome)
  const roundedTitheable = roundCurrency(titheableIncome)

  return {
    totalIncome: roundedTotal,
    titheableIncome: roundedTitheable,
    expectedTithe: calculateTenPercent(roundedTitheable),
  }
}

/**
 * Calcula o resumo acumulado histórico de entradas e dízimo esperado (10%).
 */
export function calculateCumulativeTitheSummary(
  incomes: IncomeEntry[],
): TitheSummary {
  let totalIncome = 0
  let titheableIncome = 0

  for (const entry of incomes) {
    totalIncome += entry.amount
    if (entry.isTitheable) {
      titheableIncome += entry.amount
    }
  }

  const roundedTotal = roundCurrency(totalIncome)
  const roundedTitheable = roundCurrency(titheableIncome)

  return {
    totalIncome: roundedTotal,
    titheableIncome: roundedTitheable,
    expectedTithe: calculateTenPercent(roundedTitheable),
  }
}
