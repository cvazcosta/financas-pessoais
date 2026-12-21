import { useMemo, useState } from 'react'
import {
  AccountsPanel,
  CardsPanel,
  DashboardPanel,
  ExpensesPanel,
  IncomePanel,
  StewardshipPanel,
} from './features'
import { getCardInvoiceMarker } from './features/cards/CardsPanel'
import { useFinanceState } from './storage'
import type {
  Account,
  CreditCard,
  ExpenseBill,
  IncomeEntry,
  InstallmentPurchase,
  StewardshipEntry,
} from './types/finance'

type ActiveTab =
  | 'overview'
  | 'accounts'
  | 'income'
  | 'stewardship'
  | 'expenses'
  | 'cards'

export function App() {
  const { state, setState } = useFinanceState()
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview')

  const ledgerData = useMemo(
    () => ({
      incomes: state.incomes,
      expenses: state.expenses,
      stewardshipEntries: state.stewardshipEntries,
    }),
    [state.expenses, state.incomes, state.stewardshipEntries],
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

  function handleAddCard(input: Omit<CreditCard, 'id' | 'createdAt'>) {
    const newCard: CreditCard = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      creditCards: [...prev.creditCards, newCard],
    }))
  }

  function handleUpdateCard(
    id: string,
    input: Omit<CreditCard, 'id' | 'createdAt'>,
  ) {
    setState((prev) => ({
      ...prev,
      creditCards: prev.creditCards.map((card) =>
        card.id === id
          ? {
              ...card,
              ...input,
            }
          : card,
      ),
    }))
  }

  function handleDeleteCard(id: string) {
    setState((prev) => ({
      ...prev,
      creditCards: prev.creditCards.filter((card) => card.id !== id),
      installmentPurchases: prev.installmentPurchases.filter(
        (purchase) => purchase.cardId !== id,
      ),
    }))
  }

  function handleAddPurchase(
    input: Omit<InstallmentPurchase, 'id' | 'createdAt'>,
  ) {
    const newPurchase: InstallmentPurchase = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      installmentPurchases: [...prev.installmentPurchases, newPurchase],
    }))
  }

  function handleUpdatePurchase(
    id: string,
    input: Omit<InstallmentPurchase, 'id' | 'createdAt'>,
  ) {
    setState((prev) => ({
      ...prev,
      installmentPurchases: prev.installmentPurchases.map((purchase) =>
        purchase.id === id
          ? {
              ...purchase,
              ...input,
            }
          : purchase,
      ),
    }))
  }

  function handleDeletePurchase(id: string) {
    setState((prev) => ({
      ...prev,
      installmentPurchases: prev.installmentPurchases.filter(
        (purchase) => purchase.id !== id,
      ),
    }))
  }

  function handleRenamePurchaseCategory(
    oldCategory: string,
    newCategory: string,
  ) {
    const targetKey = oldCategory.trim().toLocaleLowerCase('pt-BR')
    const nextName = newCategory.trim()
    if (!nextName) return

    setState((prev) => ({
      ...prev,
      installmentPurchases: prev.installmentPurchases.map((purchase) =>
        purchase.category.trim().toLocaleLowerCase('pt-BR') === targetKey
          ? {
              ...purchase,
              category: nextName,
            }
          : purchase,
      ),
    }))
  }

  function handleDeletePurchaseCategory(categoryToDelete: string) {
    const targetKey = categoryToDelete.trim().toLocaleLowerCase('pt-BR')
    setState((prev) => ({
      ...prev,
      installmentPurchases: prev.installmentPurchases.map((purchase) =>
        purchase.category.trim().toLocaleLowerCase('pt-BR') === targetKey
          ? {
              ...purchase,
              category: '',
            }
          : purchase,
      ),
    }))
  }

  function handlePayInvoice(params: {
    card: CreditCard
    billingMonth: string
    amount: number
    accountId: string
    paidAt: string
  }) {
    const marker = getCardInvoiceMarker(params.card.id, params.billingMonth)
    const dueDayStr = String(params.card.dueDay).padStart(2, '0')
    const newExpense: ExpenseBill = {
      id: crypto.randomUUID(),
      description: `Fatura ${params.card.name} (${params.billingMonth})`,
      amount: params.amount,
      dueDate: `${params.billingMonth}-${dueDayStr}`,
      category: 'Cartão / Crediário',
      isHousehold: false,
      status: 'paid',
      paidAt: params.paidAt,
      accountId: params.accountId,
      notes: marker,
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      expenses: [...prev.expenses, newExpense],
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
              Dashboard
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
            <button
              type="button"
              onClick={() => setActiveTab('cards')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                activeTab === 'cards'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Cartões
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {activeTab === 'overview' && (
          <DashboardPanel
            state={state}
            onReplaceState={setState}
            onNavigateToExpenses={() => setActiveTab('expenses')}
          />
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

        {activeTab === 'cards' && (
          <CardsPanel
            accounts={state.accounts}
            cards={state.creditCards}
            purchases={state.installmentPurchases}
            expenses={state.expenses}
            onAddCard={handleAddCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onAddPurchase={handleAddPurchase}
            onUpdatePurchase={handleUpdatePurchase}
            onDeletePurchase={handleDeletePurchase}
            onRenameCategory={handleRenamePurchaseCategory}
            onDeleteCategory={handleDeletePurchaseCategory}
            onPayInvoice={handlePayInvoice}
          />
        )}
      </main>
    </div>
  )
}

export default App
