import { useMemo, useState, type FormEvent } from 'react'
import { calculateStewardshipSummary, getYearMonth } from '../../domain'
import type {
  Account,
  IncomeEntry,
  StewardshipEntry,
  StewardshipType,
} from '../../types/finance'

interface StewardshipPanelProps {
  accounts: Account[]
  incomes: IncomeEntry[]
  stewardshipEntries: StewardshipEntry[]
  onAddEntry: (input: Omit<StewardshipEntry, 'id' | 'createdAt'>) => void
  onDeleteEntry: (id: string) => void
}

const TYPE_LABELS: Record<StewardshipType, string> = {
  tithe: 'Devolução de Dízimo',
  offering: 'Oferta',
}

function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function getCurrentMonthISO(): string {
  return new Date().toISOString().slice(0, 7)
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function StewardshipPanel({
  accounts,
  incomes,
  stewardshipEntries,
  onAddEntry,
  onDeleteEntry,
}: StewardshipPanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)
  const [type, setType] = useState<StewardshipType>('tithe')
  const [date, setDate] = useState(getTodayISO)
  const [amountInput, setAmountInput] = useState('')
  const [accountId, setAccountId] = useState(() => accounts[0]?.id ?? '')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const resolvedAccountId = useMemo(() => {
    if (accounts.some((account) => account.id === accountId)) {
      return accountId
    }
    return accounts[0]?.id ?? ''
  }, [accountId, accounts])

  const accountNames = useMemo(() => {
    const map: Record<string, string> = {}
    for (const account of accounts) {
      map[account.id] = account.name
    }
    return map
  }, [accounts])

  const summary = useMemo(
    () => calculateStewardshipSummary(incomes, stewardshipEntries, selectedMonth),
    [incomes, selectedMonth, stewardshipEntries],
  )

  const monthlyEntries = useMemo(
    () =>
      stewardshipEntries
        .filter((entry) => getYearMonth(entry.date) === selectedMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [selectedMonth, stewardshipEntries],
  )

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (accounts.length === 0 || !resolvedAccountId) {
      setError('Cadastre ao menos uma conta antes de registrar devoluções.')
      return
    }

    const parsedAmount = Number(amountInput.replace(',', '.'))
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Informe um valor positivo válido.')
      return
    }

    if (!date) {
      setError('Informe a data do lançamento.')
      return
    }

    const trimmedNotes = notes.trim()

    onAddEntry({
      type,
      description: trimmedNotes || TYPE_LABELS[type],
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      accountId: resolvedAccountId,
      referenceMonth: getYearMonth(date),
      notes: trimmedNotes || undefined,
    })

    setSelectedMonth(getYearMonth(date))
    setAmountInput('')
    setNotes('')
    setError(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Mordomia Cristã
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe dízimos (10% sobre entradas dizimáveis), ofertas e o saldo
            acumulado de restituição.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="stewardship-month-filter"
            className="text-xs font-medium text-slate-600"
          >
            Mês:
          </label>
          <input
            id="stewardship-month-filter"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Dízimo esperado ({selectedMonth})
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
            {formatBRL(summary.expectedTitheMonth)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Dízimo devolvido ({selectedMonth})
          </p>
          <p className="mt-1 text-xl font-semibold text-emerald-600 tabular-nums">
            {formatBRL(summary.paidTitheMonth)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Ofertas ({selectedMonth})
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
            {formatBRL(summary.offeringsMonth)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Não abatem o dízimo
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Restituição acumulada
          </p>
          <p
            className={`mt-1 text-xl font-semibold tabular-nums ${
              summary.carryoverToRestore > 0
                ? 'text-indigo-600'
                : 'text-emerald-600'
            }`}
          >
            {formatBRL(summary.carryoverToRestore)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary.carryoverToRestore > 0
              ? 'Pendente a restituir'
              : summary.carryoverToRestore < 0
                ? 'Adiantamento acumulado'
                : 'Em dia'}
            {' · '}
            {formatBRL(summary.cumulativePaidTithe)} /{' '}
            {formatBRL(summary.cumulativeExpectedTithe)}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h3 className="text-sm font-semibold text-slate-900">
          Registrar devolução de dízimo ou oferta
        </h3>

        {accounts.length === 0 && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Cadastre uma conta na aba <strong>Contas &amp; Extrato</strong>{' '}
            antes de registrar uma devolução.
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-5">
          <div>
            <label
              htmlFor="stewardship-type"
              className="block text-xs font-medium text-slate-700"
            >
              Tipo
            </label>
            <select
              id="stewardship-type"
              value={type}
              onChange={(e) => setType(e.target.value as StewardshipType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            >
              <option value="tithe">Dízimo</option>
              <option value="offering">Oferta</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="stewardship-date"
              className="block text-xs font-medium text-slate-700"
            >
              Data
            </label>
            <input
              id="stewardship-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="stewardship-amount"
              className="block text-xs font-medium text-slate-700"
            >
              Valor (R$)
            </label>
            <input
              id="stewardship-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="stewardship-account"
              className="block text-xs font-medium text-slate-700"
            >
              Conta de origem
            </label>
            <select
              id="stewardship-account"
              value={resolvedAccountId}
              onChange={(e) => setAccountId(e.target.value)}
              disabled={accounts.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 disabled:bg-slate-100"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="stewardship-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Observação
            </label>
            <input
              id="stewardship-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={accounts.length === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Registrar lançamento
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Registros de {selectedMonth} ({monthlyEntries.length})
          </h3>
        </div>

        {monthlyEntries.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            Nenhuma devolução de dízimo ou oferta registrada neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {monthlyEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {entry.description}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        entry.type === 'tithe'
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {entry.type === 'tithe' ? 'Dízimo' : 'Oferta'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {entry.date} · Conta:{' '}
                    {accountNames[entry.accountId] ?? 'Conta removida'}
                  </p>
                </div>

                <div className="flex items-center gap-3 sm:justify-end">
                  <span className="text-base font-semibold text-rose-600 tabular-nums">
                    -{formatBRL(entry.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
