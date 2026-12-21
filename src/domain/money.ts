/**
 * Converte um valor monetário em reais para centavos inteiros.
 */
export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0
  return Math.round(amount * 100)
}

/**
 * Converte centavos inteiros de volta para reais com 2 casas decimais.
 */
export function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0
  return Math.round(cents) / 100
}

/**
 * Arredonda um valor monetário para 2 casas decimais via centavos inteiros.
 */
export function roundCurrency(amount: number): number {
  return fromCents(toCents(amount))
}

/**
 * Soma uma lista de valores monetários em centavos inteiros.
 */
export function sumAmounts(amounts: number[]): number {
  const totalCents = amounts.reduce((sum, value) => sum + toCents(value), 0)
  return fromCents(totalCents)
}

/**
 * Calcula percentual sobre um valor monetário em centavos inteiros.
 */
export function calculatePercentage(amount: number, percent: number): number {
  const cents = toCents(amount)
  return fromCents(Math.round((cents * percent) / 100))
}

/**
 * Divide um valor total em N parcelas exatas em centavos, alocando eventual
 * resto de divisão na última parcela para que a soma feche exatamente.
 */
export function divideIntoInstallments(
  totalAmount: number,
  installmentsCount: number,
): number[] {
  const count = Math.max(1, Math.floor(installmentsCount))
  const totalCents = toCents(totalAmount)
  const baseCents = Math.floor(totalCents / count)
  const remainderCents = totalCents - baseCents * count

  const result: number[] = []
  for (let index = 0; index < count; index++) {
    const isLast = index === count - 1
    const cents = isLast ? baseCents + remainderCents : baseCents
    result.push(fromCents(cents))
  }
  return result
}
