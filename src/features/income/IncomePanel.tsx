import { useMemo, useState, type FormEvent } from 'react'
import {
  calculateCumulativeTitheSummary,
  calculateMonthlyTitheSummary,
  getYearMonth,
} from '../../domain'
import type { Account, IncomeEntry } from '../../types/finance'

interface IncomePanelProps {
  accounts: Account[]
  incomes: IncomeEntry[]
  onAddIncome: (input: Omit<IncomeEntry, 'id' | 'createdAt'>) => void
  onUpdateIncome: (id: string, input: Omit<IncomeEntry, 'id' | 'createdAt'>) => void
  onDeleteIncome: (id: string) => void
}

const DEFAULT_CATEGORIES = [
  'Salário',
  'Freelance',
  'Pró-labore',
  'Rendimentos',
  'Reembolso',
  'Outros',
]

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

export function IncomePanel({
  accounts,
  incomes,
  onAddIncome,
  onUpdateIncome,
  onDeleteIncome,
}: IncomePanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [amountInput, setAmountInput] = useState('')
  const [date, setDate] = useState(getTodayISO)
  const [category, setCategory] = useState('Salário')
  const [accountId, setAccountId] = useState(() => accounts[0]?.id ?? '')
  const [isTitheable, setIsTitheable] = useState(true)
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

  const monthlyIncomes = useMemo(
    () =>
      incomes
        .filter((entry) => getYearMonth(entry.date) === selectedMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [incomes, selectedMonth],
  )

  const monthlySummary = useMemo(
    () => calculateMonthlyTitheSummary(incomes, selectedMonth),
    [incomes, selectedMonth],
  )

  const cumulativeSummary = useMemo(
    () => calculateCumulativeTitheSummary(incomes),
    [incomes],
  )

  function resetForm() {
    setEditingId(null)
    setDescription('')
    setAmountInput('')
    setDate(getTodayISO())
    setCategory('Salário')
    setAccountId(accounts[0]?.id ?? '')
    setIsTitheable(true)
    setError(null)
  }

  function handleStartEdit(entry: IncomeEntry) {
    setEditingId(entry.id)
    setDescription(entry.description)
    setAmountInput(String(entry.amount))
    setDate(entry.date)
    setCategory(entry.category)
    setAccountId(entry.accountId)
    setIsTitheable(entry.isTitheable)
    setError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (accounts.length === 0 || !resolvedAccountId) {
      setError('Cadastre ao menos uma conta antes de registrar entradas.')
      return
    }

    const trimmedDescription = description.trim()
    if (!trimmedDescription) {
      setError('Informe a descrição da entrada.')
      return
    }

    const parsedAmount = Number(amountInput.replace(',', '.'))
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Informe um valor positivo válido.')
      return
    }

    if (!date) {
      setError('Informe a data da entrada.')
      return
    }

    const payload: Omit<IncomeEntry, 'id' | 'createdAt'> = {
      description: trimmedDescription,
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      category: category.trim() || 'Outros',
      accountId: resolvedAccountId,
      isTitheable,
    }

    if (editingId) {
      onUpdateIncome(editingId, payload)
    } else {
      onAddIncome(payload)
    }

    setSelectedMonth(getYearMonth(date))
    resetForm()
  }

  function handleDelete(id: string) {
    if (editingId === id) {
      resetForm()
    }
    onDeleteIncome(id)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Entradas</h2>
          <p className="mt-1 text-sm text-slate-600">
            Registre receitas e defina quais compõem a base de 10% do dízimo.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="income-month-filter"
            className="text-xs font-medium text-slate-600"
          >
            Mês:
          </label>
          <input
            id="income-month-filter"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Entradas do mês
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
            {formatBRL(monthlySummary.totalIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Base dizimável (mês)
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
            {formatBRL(monthlySummary.titheableIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Dízimo esperado (10%)
          </p>
          <p className="mt-1 text-xl font-semibold text-indigo-600 tabular-nums">
            {formatBRL(monthlySummary.expectedTithe)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            10% acumulado histórico
          </p>
          <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
            {formatBRL(cumulativeSummary.expectedTithe)}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Editar entrada' : 'Nova entrada'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancelar edição
            </button>
          )}
        </div>

        {accounts.length === 0 && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Cadastre uma conta na aba <strong>Contas &amp; Extrato</strong>{' '}
            antes de lançar uma entrada.
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="income-description"
              className="block text-xs font-medium text-slate-700"
            >
              Descrição
            </label>
            <input
              id="income-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Salário mensal"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="income-amount"
              className="block text-xs font-medium text-slate-700"
            >
              Valor (R$)
            </label>
            <input
              id="income-amount"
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
              htmlFor="income-date"
              className="block text-xs font-medium text-slate-700"
            >
              Data
            </label>
            <input
              id="income-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="income-category"
              className="block text-xs font-medium text-slate-700"
            >
              Categoria
            </label>
            <input
              id="income-category"
              type="text"
              list="income-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
            <datalist id="income-categories">
              {DEFAULT_CATEGORIES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="income-account"
              className="block text-xs font-medium text-slate-700"
            >
              Conta de destino
            </label>
            <select
              id="income-account"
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
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isTitheable}
              onChange={(e) => setIsTitheable(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            />
            <span>Dizimável — entra no cálculo de 10%</span>
          </label>

          <button
            type="submit"
            disabled={accounts.length === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {editingId ? 'Salvar alterações' : 'Registrar entrada'}
          </button>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
        )}
      </form>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Lançamentos de {selectedMonth} ({monthlyIncomes.length})
          </h3>
        </div>

        {monthlyIncomes.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            Nenhuma entrada registrada neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {monthlyIncomes.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {entry.description}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {entry.category}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        entry.isTitheable
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {entry.isTitheable ? 'Dizimável (10%)' : 'Não dizimável'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {entry.date} · Conta:{' '}
                    {accountNames[entry.accountId] ?? 'Conta removida'}
                  </p>
                </div>

                <div className="flex items-center gap-3 sm:justify-end">
                  <span className="text-base font-semibold text-emerald-600 tabular-nums">
                    +{formatBRL(entry.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(entry)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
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
