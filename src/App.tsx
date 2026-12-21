import { useMemo, useState } from 'react'
import {
  calculateStewardshipSummary,
  calculateTotalEffectiveCash,
} from './domain'
import {
  AccountsPanel,
  ExpensesPanel,
  IncomePanel,
  StewardshipPanel,
} from './features'
import { useFinanceState } from './storage'
import type {
  Account,
  ExpenseBill,
  IncomeEntry,
  StewardshipEntry,
} from './types/finance'

type ActiveTab = 'overview' | 'accounts' | 'income' | 'stewardship' | 'expenses'

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function App() {
  const { state, setState } = useFinanceState()
  const [activeTab, setActiveTab] = useState<ActiveTab>('accounts')

  const currentMonth = useMemo(() => new Date().toISOString().slice(0, 7), [])

  const ledgerData = useMemo(
    () => ({
      incomes: state.incomes,
      expenses: state.expenses,
      stewardshipEntries: state.stewardshipEntries,
    }),
    [state.expenses, state.incomes, state.stewardshipEntries],
  )

  const totalEffectiveCash = useMemo(
    () => calculateTotalEffectiveCash(state.accounts, ledgerData),
    [ledgerData, state.accounts],
  )

  const stewardshipSummary = useMemo(
    () =>
      calculateStewardshipSummary(
        state.incomes,
        state.stewardshipEntries,
        currentMonth,
      ),
    [currentMonth, state.incomes, state.stewardshipEntries],
  )

  function handleAddAccount(
    input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>,
  ) {
    const now = new Date().toISOString()
    const newAccount: Account = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    }
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, newAccount],
    }))
  }

  function handleUpdateAccount(
    id: string,
    input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>,
  ) {
    const now = new Date().toISOString()
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((account) =>
        account.id === id
          ? {
              ...account,
              ...input,
              updatedAt: now,
            }
          : account,
      ),
    }))
  }

  function handleDeleteAccount(id: string) {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((account) => account.id !== id),
    }))
  }

  function handleAddIncome(input: Omit<IncomeEntry, 'id' | 'createdAt'>) {
    const newIncome: IncomeEntry = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      incomes: [...prev.incomes, newIncome],
    }))
  }

  function handleUpdateIncome(
    id: string,
    input: Omit<IncomeEntry, 'id' | 'createdAt'>,
  ) {
    setState((prev) => ({
      ...prev,
      incomes: prev.incomes.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              ...input,
            }
          : entry,
      ),
    }))
  }

  function handleDeleteIncome(id: string) {
    setState((prev) => ({
      ...prev,
      incomes: prev.incomes.filter((entry) => entry.id !== id),
    }))
  }

  function handleAddStewardship(
    input: Omit<StewardshipEntry, 'id' | 'createdAt'>,
  ) {
    const newEntry: StewardshipEntry = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      stewardshipEntries: [...prev.stewardshipEntries, newEntry],
    }))
  }

  function handleDeleteStewardship(id: string) {
    setState((prev) => ({
      ...prev,
      stewardshipEntries: prev.stewardshipEntries.filter(
        (entry) => entry.id !== id,
      ),
    }))
  }

  function handleAddExpense(input: Omit<ExpenseBill, 'id' | 'createdAt'>) {
    const newExpense: ExpenseBill = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      expenses: [...prev.expenses, newExpense],
    }))
  }

  function handleUpdateExpense(
    id: string,
    input: Omit<ExpenseBill, 'id' | 'createdAt'>,
  ) {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((expense) =>
        expense.id === id
          ? {
              ...expense,
              ...input,
            }
          : expense,
      ),
    }))
  }

  function handleToggleExpenseStatus(id: string, accountId?: string) {
    const today = new Date().toISOString().slice(0, 10)
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((expense) => {
        if (expense.id !== id) return expense
        if (expense.status === 'pending') {
          return {
            ...expense,
            status: 'paid',
            paidAt: today,
            accountId: accountId ?? expense.accountId ?? prev.accounts[0]?.id,
          }
        }
        return {
          ...expense,
          status: 'pending',
          paidAt: undefined,
        }
      }),
    }))
  }

  function handleDeleteExpense(id: string) {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((expense) => expense.id !== id),
    }))
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-600" />
            <h1 className="text-lg font-semibold tracking-tight">
              Finanças &amp; Mordomia
            </h1>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'overview'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Visão Geral
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'accounts'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Contas &amp; Extrato
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('income')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'income'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Entradas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stewardship')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'stewardship'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Mordomia
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expenses')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'expenses'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Despesas &amp; Casa
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {activeTab === 'overview' && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Resumo atual
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Visão consolidada do dinheiro efetivo em suas contas e mordomia.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Dinheiro efetivo
                </p>
                <p className="mt-1 text-xl font-semibold text-indigo-600 tabular-nums">
                  {formatBRL(totalEffectiveCash)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Dízimo esperado ({currentMonth})
                </p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {formatBRL(stewardshipSummary.expectedTitheMonth)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Restituição acumulada
                </p>
                <p
                  className={`mt-1 text-xl font-semibold tabular-nums ${
                    stewardshipSummary.carryoverToRestore > 0
                      ? 'text-indigo-600'
                      : 'text-emerald-600'
                  }`}
                >
                  {formatBRL(stewardshipSummary.carryoverToRestore)}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'accounts' && (
          <AccountsPanel
            accounts={state.accounts}
            ledgerData={ledgerData}
            onAddAccount={handleAddAccount}
            onUpdateAccount={handleUpdateAccount}
            onDeleteAccount={handleDeleteAccount}
          />
        )}

        {activeTab === 'income' && (
          <IncomePanel
            accounts={state.accounts}
            incomes={state.incomes}
            onAddIncome={handleAddIncome}
            onUpdateIncome={handleUpdateIncome}
            onDeleteIncome={handleDeleteIncome}
          />
        )}

        {activeTab === 'stewardship' && (
          <StewardshipPanel
            accounts={state.accounts}
            incomes={state.incomes}
            stewardshipEntries={state.stewardshipEntries}
            onAddEntry={handleAddStewardship}
            onDeleteEntry={handleDeleteStewardship}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesPanel
            accounts={state.accounts}
            expenses={state.expenses}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onToggleStatus={handleToggleExpenseStatus}
            onDeleteExpense={handleDeleteExpense}
          />
        )}
      </main>
    </div>
  )
}

export default App
