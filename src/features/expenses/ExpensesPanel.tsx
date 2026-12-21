import { useMemo, useState, type FormEvent } from 'react'
import {
  getExpenseCashDate,
  getPaidExpensesForMonth,
  getPendingExpenses,
  sumMonthlyPaidExpenses,
  sumPendingExpenses,
} from '../../domain'
import type { Account, ExpenseBill, ExpenseStatus } from '../../types/finance'

interface ExpensesPanelProps {
  accounts: Account[]
  expenses: ExpenseBill[]
  onAddExpense: (input: Omit<ExpenseBill, 'id' | 'createdAt'>) => void
  onUpdateExpense: (
    id: string,
    input: Omit<ExpenseBill, 'id' | 'createdAt'>,
  ) => void
  onToggleStatus: (id: string, accountId?: string) => void
  onDeleteExpense: (id: string) => void
}

const DEFAULT_CATEGORIES = [
  'Moradia',
  'Energia',
  'Água',
  'Internet',
  'Alimentação',
  'Transporte',
  'Saúde',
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

export function ExpensesPanel({
  accounts,
  expenses,
  onAddExpense,
  onUpdateExpense,
  onToggleStatus,
  onDeleteExpense,
}: ExpensesPanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [amountInput, setAmountInput] = useState('')
  const [dueDate, setDueDate] = useState(getTodayISO)
  const [category, setCategory] = useState('Moradia')
  const [isHousehold, setIsHousehold] = useState(true)
  const [status, setStatus] = useState<ExpenseStatus>('pending')
  const [paidAt, setPaidAt] = useState(getTodayISO)
  const [accountId, setAccountId] = useState(() => accounts[0]?.id ?? '')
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

  const pendingExpenses = useMemo(
    () => getPendingExpenses(expenses),
    [expenses],
  )
  const pendingTotal = useMemo(() => sumPendingExpenses(expenses), [expenses])

  const paidInMonth = useMemo(
    () => getPaidExpensesForMonth(expenses, selectedMonth),
    [expenses, selectedMonth],
  )
  const paidInMonthTotal = useMemo(
    () => sumMonthlyPaidExpenses(expenses, selectedMonth),
    [expenses, selectedMonth],
  )

  function resetForm() {
    setEditingId(null)
    setDescription('')
    setAmountInput('')
    setDueDate(getTodayISO())
    setCategory('Moradia')
    setIsHousehold(true)
    setStatus('pending')
    setPaidAt(getTodayISO())
    setAccountId(accounts[0]?.id ?? '')
    setError(null)
  }

  function handleStartEdit(expense: ExpenseBill) {
    setEditingId(expense.id)
    setDescription(expense.description)
    setAmountInput(String(expense.amount))
    setDueDate(expense.dueDate)
    setCategory(expense.category)
    setIsHousehold(expense.isHousehold)
    setStatus(expense.status)
    setPaidAt(expense.paidAt ?? getTodayISO())
    setAccountId(expense.accountId ?? accounts[0]?.id ?? '')
    setError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedDescription = description.trim()
    if (!trimmedDescription) {
      setError('Informe a descrição da despesa ou conta.')
      return
    }

    const parsedAmount = Number(amountInput.replace(',', '.'))
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Informe um valor positivo válido.')
      return
    }

    if (!dueDate) {
      setError('Informe a data de vencimento.')
      return
    }

    if (status === 'paid' && (!resolvedAccountId || accounts.length === 0)) {
      setError(
        'Para marcar como paga, cadastre e selecione uma conta de pagamento.',
      )
      return
    }

    const payload: Omit<ExpenseBill, 'id' | 'createdAt'> = {
      description: trimmedDescription,
      amount: Math.round(parsedAmount * 100) / 100,
      dueDate,
      category: category.trim() || 'Outros',
      isHousehold,
      status,
      paidAt: status === 'paid' ? paidAt || getTodayISO() : undefined,
      accountId: resolvedAccountId || undefined,
    }

    if (editingId) {
      onUpdateExpense(editingId, payload)
    } else {
      onAddExpense(payload)
    }

    resetForm()
  }

  function handleDelete(id: string) {
    if (editingId === id) {
      resetForm()
    }
    onDeleteExpense(id)
  }

  function handleQuickToggle(expense: ExpenseBill) {
    if (expense.status === 'pending') {
      const targetAccountId = expense.accountId ?? resolvedAccountId
      if (!targetAccountId) {
        setError(
          'Cadastre uma conta em Contas & Extrato antes de marcar como paga.',
        )
        return
      }
      onToggleStatus(expense.id, targetAccountId)
    } else {
      onToggleStatus(expense.id)
    }
    setError(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Despesas &amp; Contas da Casa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Regime de caixa: apenas despesas pagas afetam o extrato e as saídas
            efetivas do mês de pagamento.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="expense-month-filter"
            className="text-xs font-medium text-slate-600"
          >
            Mês pago:
          </label>
          <input
            id="expense-month-filter"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            A vencer (pendentes)
          </p>
          <p className="mt-1 text-xl font-semibold text-amber-600 tabular-nums">
            {formatBRL(pendingTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pendingExpenses.length} lançamento(s) aguardando pagamento
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Saídas pagas ({selectedMonth})
          </p>
          <p className="mt-1 text-xl font-semibold text-rose-600 tabular-nums">
            {formatBRL(paidInMonthTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {paidInMonth.length} lançamento(s) quitado(s) no mês
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Editar despesa' : 'Nova despesa ou conta'}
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

        <div className="mt-4 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="expense-description"
              className="block text-xs font-medium text-slate-700"
            >
              Descrição
            </label>
            <input
              id="expense-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Energia elétrica, Internet"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="expense-amount"
              className="block text-xs font-medium text-slate-700"
            >
              Valor (R$)
            </label>
            <input
              id="expense-amount"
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
              htmlFor="expense-due-date"
              className="block text-xs font-medium text-slate-700"
            >
              Vencimento
            </label>
            <input
              id="expense-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="expense-category"
              className="block text-xs font-medium text-slate-700"
            >
              Categoria
            </label>
            <input
              id="expense-category"
              type="text"
              list="expense-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
            <datalist id="expense-categories">
              {DEFAULT_CATEGORIES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="expense-status"
              className="block text-xs font-medium text-slate-700"
            >
              Status
            </label>
            <select
              id="expense-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            >
              <option value="pending">Pendente</option>
              <option value="paid">Pago</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="expense-account"
              className="block text-xs font-medium text-slate-700"
            >
              Conta de pagamento
            </label>
            <select
              id="expense-account"
              value={resolvedAccountId}
              onChange={(e) => setAccountId(e.target.value)}
              disabled={accounts.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 disabled:bg-slate-100"
            >
              {accounts.length === 0 ? (
                <option value="">Nenhuma conta cadastrada</option>
              ) : (
                accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {status === 'paid' && (
            <div>
              <label
                htmlFor="expense-paid-at"
                className="block text-xs font-medium text-slate-700"
              >
                Data do pagamento
              </label>
              <input
                id="expense-paid-at"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>
          )}

          <div className="flex items-end sm:col-span-3">
            <label className="inline-flex items-center gap-2 py-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isHousehold}
                onChange={(e) => setIsHousehold(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              />
              <span>Conta da casa (energia, água, internet, moradia)</span>
            </label>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {editingId ? 'Salvar alterações' : 'Adicionar despesa'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Contas a vencer ({pendingExpenses.length})
          </h3>
        </div>

        {pendingExpenses.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            Nenhuma despesa pendente no momento.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {pendingExpenses.map((expense) => (
              <li
                key={expense.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {expense.description}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {expense.category}
                    </span>
                    {expense.isHousehold && (
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">
                        Casa
                      </span>
                    )}
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                      Pendente
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    Vencimento: {expense.dueDate}
                    {expense.accountId && accountNames[expense.accountId]
                      ? ` · Conta prevista: ${accountNames[expense.accountId]}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="mr-2 text-base font-semibold text-slate-900 tabular-nums">
                    {formatBRL(expense.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickToggle(expense)}
                    className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    Marcar pago
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(expense)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(expense.id)}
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

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Despesas pagas em {selectedMonth} ({paidInMonth.length})
          </h3>
        </div>

        {paidInMonth.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            Nenhuma despesa paga registrada neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {paidInMonth.map((expense) => (
              <li
                key={expense.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {expense.description}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {expense.category}
                    </span>
                    {expense.isHousehold && (
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">
                        Casa
                      </span>
                    )}
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      Pago
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    Pago em: {getExpenseCashDate(expense)} · Vencimento:{' '}
                    {expense.dueDate} · Conta:{' '}
                    {expense.accountId
                      ? (accountNames[expense.accountId] ?? 'Conta removida')
                      : 'Não informada'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="mr-2 text-base font-semibold text-rose-600 tabular-nums">
                    -{formatBRL(expense.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickToggle(expense)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Reabrir (pendente)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(expense)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(expense.id)}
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
