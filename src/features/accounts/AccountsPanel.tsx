import { useMemo, useState, type FormEvent } from 'react'
import {
  buildAccountLedger,
  calculateAccountBalances,
  calculateTotalEffectiveCash,
  type LedgerSourceData,
} from '../../domain'
import type { Account, AccountType, LedgerEventSource } from '../../types/finance'

interface AccountsPanelProps {
  accounts: Account[]
  ledgerData: LedgerSourceData
  onAddAccount: (input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>) => void
  onUpdateAccount: (
    id: string,
    input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>,
  ) => void
  onDeleteAccount: (id: string) => void
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Conta corrente',
  wallet: 'Carteira',
  savings: 'Poupança',
  reserve: 'Reserva',
}

const SOURCE_LABELS: Record<LedgerEventSource, string> = {
  income: 'Entrada',
  expense: 'Despesa',
  stewardship: 'Mordomia',
  card_bill: 'Fatura',
  adjustment: 'Ajuste',
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export function AccountsPanel({
  accounts,
  ledgerData,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
}: AccountsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('checking')
  const [initialBalanceInput, setInitialBalanceInput] = useState('0')
  const [error, setError] = useState<string | null>(null)
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null)

  const balances = useMemo(
    () => calculateAccountBalances(accounts, ledgerData),
    [accounts, ledgerData],
  )

  const totalEffectiveCash = useMemo(
    () => calculateTotalEffectiveCash(accounts, ledgerData),
    [accounts, ledgerData],
  )

  const expandedLedger = useMemo(() => {
    if (!expandedAccountId) return []
    const account = accounts.find((item) => item.id === expandedAccountId)
    if (!account) return []
    return buildAccountLedger(account, ledgerData)
  }, [accounts, expandedAccountId, ledgerData])

  function resetForm() {
    setEditingId(null)
    setName('')
    setType('checking')
    setInitialBalanceInput('0')
    setError(null)
  }

  function handleStartEdit(account: Account) {
    setEditingId(account.id)
    setName(account.name)
    setType(account.type)
    setInitialBalanceInput(String(account.initialBalance))
    setError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Informe o nome da conta ou reserva.')
      return
    }

    const parsedBalance = Number(initialBalanceInput.replace(',', '.'))
    if (!Number.isFinite(parsedBalance)) {
      setError('Informe um saldo inicial numérico válido.')
      return
    }

    const payload = {
      name: trimmedName,
      type,
      initialBalance: Math.round(parsedBalance * 100) / 100,
    }

    if (editingId) {
      onUpdateAccount(editingId, payload)
    } else {
      onAddAccount(payload)
    }

    resetForm()
  }

  function handleDelete(account: Account) {
    if (expandedAccountId === account.id) {
      setExpandedAccountId(null)
    }
    if (editingId === account.id) {
      resetForm()
    }
    onDeleteAccount(account.id)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Contas &amp; Extrato
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Saldos calculados automaticamente a partir do saldo inicial e das
            movimentações aplicadas.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:text-right">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Dinheiro efetivo total
          </p>
          <p className="mt-1 text-2xl font-semibold text-indigo-600 tabular-nums">
            {formatBRL(totalEffectiveCash)}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Editar conta' : 'Nova conta ou reserva'}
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

        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="account-name"
              className="block text-xs font-medium text-slate-700"
            >
              Nome
            </label>
            <input
              id="account-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Nubank, Carteira, Reserva"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="account-type"
              className="block text-xs font-medium text-slate-700"
            >
              Tipo
            </label>
            <select
              id="account-type"
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            >
              {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((key) => (
                <option key={key} value={key}>
                  {ACCOUNT_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="account-initial-balance"
              className="block text-xs font-medium text-slate-700"
            >
              Saldo inicial (R$)
            </label>
            <input
              id="account-initial-balance"
              type="text"
              inputMode="decimal"
              value={initialBalanceInput}
              onChange={(e) => setInitialBalanceInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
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
            {editingId ? 'Salvar alterações' : 'Adicionar conta'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Contas cadastradas ({accounts.length})
          </h3>
        </div>

        {accounts.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-500">
            Nenhuma conta ou reserva cadastrada ainda.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {accounts.map((account) => {
              const currentBalance = balances[account.id] ?? account.initialBalance
              const isExpanded = expandedAccountId === account.id

              return (
                <li key={account.id} className="px-6 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">
                          {account.name}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {ACCOUNT_TYPE_LABELS[account.type]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        Saldo inicial: {formatBRL(account.initialBalance)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-xs text-slate-500">Saldo atual</p>
                        <p
                          className={`text-base font-semibold tabular-nums ${
                            currentBalance < 0
                              ? 'text-rose-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {formatBRL(currentBalance)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAccountId(isExpanded ? null : account.id)
                          }
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {isExpanded ? 'Ocultar extrato' : 'Extrato'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(account)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(account)}
                          className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>Extrato da conta</span>
                        <span className="tabular-nums">
                          Abertura: {formatBRL(account.initialBalance)}
                        </span>
                      </div>

                      {expandedLedger.length === 0 ? (
                        <p className="mt-3 text-xs text-slate-500">
                          Nenhuma movimentação aplicada nesta conta até o
                          momento.
                        </p>
                      ) : (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="pb-2 font-medium">Data</th>
                                <th className="pb-2 font-medium">Descrição</th>
                                <th className="pb-2 font-medium">Origem</th>
                                <th className="pb-2 text-right font-medium">
                                  Valor
                                </th>
                                <th className="pb-2 text-right font-medium">
                                  Saldo após
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {expandedLedger.map((item) => (
                                <tr key={item.id}>
                                  <td className="py-2 text-slate-600 tabular-nums">
                                    {item.date}
                                  </td>
                                  <td className="py-2 font-medium text-slate-900">
                                    {item.description}
                                  </td>
                                  <td className="py-2 text-slate-600">
                                    {SOURCE_LABELS[item.source]}
                                  </td>
                                  <td
                                    className={`py-2 text-right font-medium tabular-nums ${
                                      item.type === 'inflow'
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
                                    }`}
                                  >
                                    {item.type === 'inflow' ? '+' : '-'}
                                    {formatBRL(item.amount)}
                                  </td>
                                  <td className="py-2 text-right font-medium text-slate-900 tabular-nums">
                                    {formatBRL(item.balanceAfter)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
