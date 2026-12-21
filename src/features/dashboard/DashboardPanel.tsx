import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  calculateMonthlyTitheSummary,
  calculateStewardshipSummary,
  calculateTotalEffectiveCash,
  fromCents,
  getMonthlyInvoicesByCard,
  getPendingExpenses,
  sumAmounts,
  sumMonthlyPaidExpenses,
  toCents,
} from '../../domain'
import {
  exportBackupJson,
  importBackupJson,
  type FinanceState,
} from '../../storage'
import { getCardInvoiceMarker } from '../cards/CardsPanel'

interface DashboardPanelProps {
  state: FinanceState
  onReplaceState: (nextState: FinanceState) => void
  onNavigateToExpenses?: () => void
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

export function DashboardPanel({
  state,
  onReplaceState,
  onNavigateToExpenses,
}: DashboardPanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)
  const [pendingImport, setPendingImport] = useState<FinanceState | null>(null)
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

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

  const monthlyIncomeSummary = useMemo(
    () => calculateMonthlyTitheSummary(state.incomes, selectedMonth),
    [selectedMonth, state.incomes],
  )

  const stewardshipSummary = useMemo(
    () =>
      calculateStewardshipSummary(
        state.incomes,
        state.stewardshipEntries,
        selectedMonth,
      ),
    [selectedMonth, state.incomes, state.stewardshipEntries],
  )

  const paidExpensesMonth = useMemo(
    () => sumMonthlyPaidExpenses(state.expenses, selectedMonth),
    [selectedMonth, state.expenses],
  )

  const unpaidInvoicesMonth = useMemo(() => {
    const paidMarkers = new Set(
      state.expenses
        .filter(
          (expense) =>
            expense.status === 'paid' &&
            expense.notes?.startsWith('card_bill:'),
        )
        .map((expense) => expense.notes as string),
    )

    const invoices = getMonthlyInvoicesByCard(
      state.creditCards,
      state.installmentPurchases,
      selectedMonth,
    )

    const totalCents = invoices.reduce((sum, invoice) => {
      const marker = getCardInvoiceMarker(invoice.cardId, selectedMonth)
      if (paidMarkers.has(marker)) return sum
      return sum + toCents(invoice.totalAmount)
    }, 0)

    return fromCents(totalCents)
  }, [
    selectedMonth,
    state.creditCards,
    state.expenses,
    state.installmentPurchases,
  ])

  const stewardshipOutflowsMonth = useMemo(
    () =>
      sumAmounts([
        stewardshipSummary.paidTitheMonth,
        stewardshipSummary.offeringsMonth,
      ]),
    [stewardshipSummary.offeringsMonth, stewardshipSummary.paidTitheMonth],
  )

  const totalOutflowsMonth = useMemo(
    () =>
      sumAmounts([
        paidExpensesMonth,
        stewardshipOutflowsMonth,
        unpaidInvoicesMonth,
      ]),
    [paidExpensesMonth, stewardshipOutflowsMonth, unpaidInvoicesMonth],
  )

  const monthlyBalance = useMemo(
    () =>
      fromCents(
        toCents(monthlyIncomeSummary.totalIncome) - toCents(totalOutflowsMonth),
      ),
    [monthlyIncomeSummary.totalIncome, totalOutflowsMonth],
  )

  const upcomingExpenses = useMemo(
    () => getPendingExpenses(state.expenses).slice(0, 5),
    [state.expenses],
  )

  function handleExport() {
    try {
      exportBackupJson(state)
      setBackupMessage({
        type: 'success',
        text: 'Backup JSON exportado com sucesso.',
      })
    } catch (error) {
      setBackupMessage({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Não foi possível exportar o backup.',
      })
    }
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const result = await importBackupJson(file)
    if (!result.ok) {
      setBackupMessage({ type: 'error', text: result.error })
      setPendingImport(null)
      return
    }

    setBackupMessage(null)
    setPendingImport(result.state)
  }

  function handleConfirmImport() {
    if (!pendingImport) return
    onReplaceState(pendingImport)
    setPendingImport(null)
    setBackupMessage({
      type: 'success',
      text: 'Backup restaurado e salvo no armazenamento local.',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Dashboard Financeiro &amp; Mordomia
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Visão mensal em regime de caixa, dinheiro efetivo e fidelidade.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="dashboard-month"
            className="text-xs font-medium text-slate-600"
          >
            Competência:
          </label>
          <input
            id="dashboard-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Dinheiro efetivo total
          </p>
          <p className="mt-1 text-2xl font-semibold text-indigo-600 tabular-nums">
            {formatBRL(totalEffectiveCash)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {state.accounts.length} conta(s) / reserva(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Entradas ({selectedMonth})
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
            {formatBRL(monthlyIncomeSummary.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Dizimável: {formatBRL(monthlyIncomeSummary.titheableIncome)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Saídas ({selectedMonth})
          </p>
          <p className="mt-1 text-2xl font-semibold text-rose-600 tabular-nums">
            {formatBRL(totalOutflowsMonth)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Contas {formatBRL(paidExpensesMonth)} · Mordomia{' '}
            {formatBRL(stewardshipOutflowsMonth)}
            {unpaidInvoicesMonth > 0
              ? ` · Faturas ${formatBRL(unpaidInvoicesMonth)}`
              : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Balanço do mês
          </p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              monthlyBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatBRL(monthlyBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Entradas − Saídas</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Mordomia Cristã
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Dízimo do mês ({selectedMonth})
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                {formatBRL(stewardshipSummary.paidTitheMonth)}{' '}
                <span className="text-xs font-normal text-slate-500">
                  / {formatBRL(stewardshipSummary.expectedTitheMonth)}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Ofertas no mês: {formatBRL(stewardshipSummary.offeringsMonth)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Saldo acumulado a restituir
              </p>
              <p
                className={`mt-1 text-lg font-semibold tabular-nums ${
                  stewardshipSummary.carryoverToRestore > 0
                    ? 'text-indigo-600'
                    : 'text-emerald-600'
                }`}
              >
                {formatBRL(stewardshipSummary.carryoverToRestore)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {stewardshipSummary.carryoverToRestore > 0
                  ? 'Pendente de restituição'
                  : stewardshipSummary.carryoverToRestore < 0
                    ? 'Adiantamento acumulado'
                    : 'Em dia'}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Próximos vencimentos
            </h3>
            {onNavigateToExpenses && (
              <button
                type="button"
                onClick={onNavigateToExpenses}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Ver despesas
              </button>
            )}
          </div>

          {upcomingExpenses.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Nenhuma conta pendente a vencer.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200">
              {upcomingExpenses.map((expense) => (
                <li
                  key={expense.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {expense.description}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Vence em {expense.dueDate} · {expense.category}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatBRL(expense.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Backup &amp; Restauração (JSON)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Exporte seus dados locais para segurança ou restaure um arquivo
              exportado anteriormente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />
          </div>
        </div>

        {backupMessage && (
          <p
            className={`mt-3 text-xs font-medium ${
              backupMessage.type === 'success'
                ? 'text-emerald-600'
                : 'text-rose-600'
            }`}
          >
            {backupMessage.text}
          </p>
        )}
      </div>

      {pendingImport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h4
              id="import-confirm-title"
              className="text-base font-semibold text-slate-900"
            >
              Confirmar restauração de backup
            </h4>
            <p className="mt-2 text-sm text-slate-600">
              Esta ação substituirá todos os dados atuais salvos no navegador
              pelos dados do arquivo selecionado.
            </p>
            <ul className="mt-4 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 tabular-nums">
              <li>Contas: {pendingImport.accounts.length}</li>
              <li>Entradas: {pendingImport.incomes.length}</li>
              <li>Despesas: {pendingImport.expenses.length}</li>
              <li>Cartões/Crediários: {pendingImport.creditCards.length}</li>
              <li>Compras: {pendingImport.installmentPurchases.length}</li>
              <li>Mordomia: {pendingImport.stewardshipEntries.length}</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Confirmar substituição
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
