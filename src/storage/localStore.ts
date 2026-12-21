import type {
  Account,
  BackupPayload,
  CreditCard,
  ExpenseBill,
  IncomeEntry,
  InstallmentPurchase,
  StewardshipEntry,
} from '../types/finance'

export const STORAGE_KEY = 'financas_mordomia_state'
export const CURRENT_SCHEMA_VERSION = 1 as const

export interface FinanceState {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION
  updatedAt: string
  accounts: Account[]
  incomes: IncomeEntry[]
  expenses: ExpenseBill[]
  creditCards: CreditCard[]
  installmentPurchases: InstallmentPurchase[]
  stewardshipEntries: StewardshipEntry[]
}

export type ImportBackupResult =
  | { ok: true; state: FinanceState }
  | { ok: false; error: string }

type UnknownRecord = Record<string, unknown>

function isPlainObject(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasLocalStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function hasStringId(item: unknown): item is { id: string } {
  return isPlainObject(item) && typeof item.id === 'string' && item.id.length > 0
}

function readCollection<T>(
  record: UnknownRecord,
  key: keyof Omit<FinanceState, 'schemaVersion' | 'updatedAt'>,
  strict: boolean,
): T[] {
  const value = record[key]
  if (value === undefined) {
    if (strict) {
      throw new Error(`Estrutura inválida: campo obrigatório "${key}" ausente no backup.`)
    }
    return []
  }

  if (!Array.isArray(value)) {
    throw new Error(`Estrutura inválida: o campo "${key}" deve ser uma lista.`)
  }

  if (strict && !value.every(hasStringId)) {
    throw new Error(`Estrutura inválida: todos os itens de "${key}" devem possuir um "id" válido.`)
  }

  return value as T[]
}

export function createEmptyState(): FinanceState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    accounts: [],
    incomes: [],
    expenses: [],
    creditCards: [],
    installmentPurchases: [],
    stewardshipEntries: [],
  }
}

/**
 * Converte e normaliza dados brutos (de versões anteriores ou atuais) para o schema atual.
 */
export function migrateState(raw: unknown, options: { strict?: boolean } = {}): FinanceState {
  const { strict = false } = options

  if (!isPlainObject(raw)) {
    throw new Error('Dados inválidos: o conteúdo não é um objeto JSON válido.')
  }

  const rawVersion = raw.schemaVersion
  if (rawVersion !== undefined && typeof rawVersion !== 'number') {
    throw new Error('Versão de schema inválida no arquivo.')
  }

  const version = rawVersion ?? 0
  if (!Number.isInteger(version) || version < 0) {
    throw new Error('Versão de schema inválida no arquivo.')
  }

  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Versão de schema não suportada (v${version}). Atualize a aplicação para carregar estes dados.`,
    )
  }

  const updatedAt =
    typeof raw.updatedAt === 'string'
      ? raw.updatedAt
      : typeof raw.exportedAt === 'string'
        ? raw.exportedAt
        : new Date().toISOString()

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt,
    accounts: readCollection<Account>(raw, 'accounts', strict),
    incomes: readCollection<IncomeEntry>(raw, 'incomes', strict),
    expenses: readCollection<ExpenseBill>(raw, 'expenses', strict),
    creditCards: readCollection<CreditCard>(raw, 'creditCards', strict),
    installmentPurchases: readCollection<InstallmentPurchase>(
      raw,
      'installmentPurchases',
      strict,
    ),
    stewardshipEntries: readCollection<StewardshipEntry>(raw, 'stewardshipEntries', strict),
  }
}

export function loadState(): FinanceState {
  if (!hasLocalStorage()) {
    return createEmptyState()
  }

  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY)
    if (!serialized) {
      return createEmptyState()
    }

    const parsed: unknown = JSON.parse(serialized)
    return migrateState(parsed)
  } catch (error) {
    console.warn('Falha ao carregar estado do localStorage; iniciando estado vazio.', error)
    return createEmptyState()
  }
}

export function saveState(state: FinanceState): void {
  if (!hasLocalStorage()) {
    return
  }

  const payload: FinanceState = {
    ...state,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

export function toBackupPayload(state: FinanceState): BackupPayload {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    accounts: state.accounts,
    incomes: state.incomes,
    expenses: state.expenses,
    creditCards: state.creditCards,
    installmentPurchases: state.installmentPurchases,
    stewardshipEntries: state.stewardshipEntries,
  }
}

export function exportBackupJson(state: FinanceState): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Exportação de arquivo indisponível neste ambiente.')
  }

  const payload = toBackupPayload(state)
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  const dateSlug = payload.exportedAt.slice(0, 10)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `financas-mordomia-backup-${dateSlug}.json`
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export async function importBackupJson(file: File): Promise<ImportBackupResult> {
  try {
    const text = await file.text()
    if (!text.trim()) {
      return { ok: false, error: 'O arquivo selecionado está vazio.' }
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return { ok: false, error: 'Arquivo JSON inválido ou corrompido.' }
    }

    if (!isPlainObject(parsed)) {
      return { ok: false, error: 'O backup deve conter um objeto JSON válido.' }
    }

    if (parsed.schemaVersion === undefined) {
      return { ok: false, error: 'Backup inválido: campo "schemaVersion" ausente.' }
    }

    const migrated = migrateState(parsed, { strict: true })
    return { ok: true, state: migrated }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido ao importar o arquivo de backup.'
    return { ok: false, error: message }
  }
}
