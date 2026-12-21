import { useMemo, useState, type FormEvent } from 'react'
import {
  getMonthlyInvoicesByCard,
  suggestFirstBillingMonth,
  sumMonthlyCardInvoices,
} from '../../domain'
import type {
  Account,
  CreditCard,
  CreditInstrumentKind,
  ExpenseBill,
  InstallmentPurchase,
} from '../../types/finance'

interface CardsPanelProps {
  accounts: Account[]
  cards: CreditCard[]
  purchases: InstallmentPurchase[]
  expenses: ExpenseBill[]
  onAddCard: (input: Omit<CreditCard, 'id' | 'createdAt'>) => void
  onDeleteCard: (id: string) => void
  onAddPurchase: (input: Omit<InstallmentPurchase, 'id' | 'createdAt'>) => void
  onDeletePurchase: (id: string) => void
  onPayInvoice: (params: {
    card: CreditCard
    billingMonth: string
    amount: number
    accountId: string
    paidAt: string
  }) => void
}

const KIND_LABELS: Record<CreditInstrumentKind, string> = {
  credit_card: 'Cartão de Crédito',
  store_credit: 'Crediário',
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

export function getCardInvoiceMarker(cardId: string, billingMonth: string): string {
  return `card_bill:${cardId}:${billingMonth}`
}

export function CardsPanel({
  accounts,
  cards,
  purchases,
  expenses,
  onAddCard,
  onDeleteCard,
  onAddPurchase,
  onDeletePurchase,
  onPayInvoice,
}: CardsPanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)

  // Formulário de cartão/crediário
  const [cardName, setCardName] = useState('')
  const [cardKind, setCardKind] = useState<CreditInstrumentKind>('credit_card')
  const [closingDay, setClosingDay] = useState('10')
  const [dueDay, setDueDay] = useState('17')
  const [cardError, setCardError] = useState<string | null>(null)

  // Formulário de compra
  const [purchaseCardId, setPurchaseCardId] = useState(() => cards[0]?.id ?? '')
  const [purchaseDescription, setPurchaseDescription] = useState('')
  const [purchaseAmount, setPurchaseAmount] = useState('')
  const [installmentsCount, setInstallmentsCount] = useState('1')
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO)
  const [firstBillingMonth, setFirstBillingMonth] = useState(getCurrentMonthISO)
  const [purchaseCategory, setPurchaseCategory] = useState('Compras')
  const [purchaseError, setPurchaseError] = useState<string | null>(null)

  // Conta selecionada para pagamento de fatura
  const [paymentAccountId, setPaymentAccountId] = useState(
    () => accounts[0]?.id ?? '',
  )
  const [paymentDate, setPaymentDate] = useState(getTodayISO)
  const [paymentError, setPaymentError] = useState<string | null>(null)

  const resolvedPurchaseCardId = useMemo(() => {
    if (cards.some((card) => card.id === purchaseCardId)) {
      return purchaseCardId
    }
    return cards[0]?.id ?? ''
  }, [cards, purchaseCardId])

  const resolvedPaymentAccountId = useMemo(() => {
    if (accounts.some((account) => account.id === paymentAccountId)) {
      return paymentAccountId
    }
    return accounts[0]?.id ?? ''
  }, [accounts, paymentAccountId])

  const invoices = useMemo(
    () => getMonthlyInvoicesByCard(cards, purchases, selectedMonth),
    [cards, purchases, selectedMonth],
  )

  const totalInvoicesMonth = useMemo(
    () => sumMonthlyCardInvoices(purchases, selectedMonth),
    [purchases, selectedMonth],
  )

  const paidMarkers = useMemo(() => {
    const set = new Set<string>()
    for (const expense of expenses) {
      if (expense.status === 'paid' && expense.notes?.startsWith('card_bill:')) {
        set.add(expense.notes)
      }
    }
    return set
  }, [expenses])

  function handleAddCardSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = cardName.trim()
    if (!trimmedName) {
      setCardError('Informe o nome do cartão ou crediário.')
      return
    }

    const closing = Number(closingDay)
    const due = Number(dueDay)
    if (
      !Number.isInteger(closing) ||
      closing < 1 ||
      closing > 31 ||
      !Number.isInteger(due) ||
      due < 1 ||
      due > 31
    ) {
      setCardError('Informe dias de fechamento e vencimento entre 1 e 31.')
      return
    }

    onAddCard({
      name: trimmedName,
      kind: cardKind,
      closingDay: closing,
      dueDay: due,
    })

    setCardName('')
    setCardError(null)
  }

  function handlePurchaseDateChange(nextDate: string) {
    setPurchaseDate(nextDate)
    const card = cards.find((item) => item.id === resolvedPurchaseCardId)
    if (card && nextDate) {
      setFirstBillingMonth(suggestFirstBillingMonth(nextDate, card.closingDay))
    }
  }

  function handlePurchaseCardChange(nextCardId: string) {
    setPurchaseCardId(nextCardId)
    const card = cards.find((item) => item.id === nextCardId)
    if (card && purchaseDate) {
      setFirstBillingMonth(
        suggestFirstBillingMonth(purchaseDate, card.closingDay),
      )
    }
  }

  function handleAddPurchaseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (cards.length === 0 || !resolvedPurchaseCardId) {
      setPurchaseError('Cadastre ao menos um cartão ou crediário primeiro.')
      return
    }

    const trimmedDescription = purchaseDescription.trim()
    if (!trimmedDescription) {
      setPurchaseError('Informe a descrição da compra.')
      return
    }

    const parsedTotal = Number(purchaseAmount.replace(',', '.'))
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setPurchaseError('Informe um valor total positivo válido.')
      return
    }

    const parsedInstallments = Number(installmentsCount)
    if (!Number.isInteger(parsedInstallments) || parsedInstallments < 1) {
      setPurchaseError('Informe um número de parcelas válido (1 ou mais).')
      return
    }

    if (!purchaseDate || !firstBillingMonth) {
      setPurchaseError('Informe a data da compra e o mês da primeira fatura.')
      return
    }

    const roundedTotal = Math.round(parsedTotal * 100) / 100
    const installmentAmount =
      Math.round((roundedTotal / parsedInstallments) * 100) / 100

    onAddPurchase({
      cardId: resolvedPurchaseCardId,
      description: trimmedDescription,
      totalAmount: roundedTotal,
      installmentsCount: parsedInstallments,
      installmentAmount,
      purchaseDate,
      firstBillingMonth,
      category: purchaseCategory.trim() || 'Compras',
    })

    setSelectedMonth(firstBillingMonth)
    setPurchaseDescription('')
    setPurchaseAmount('')
    setInstallmentsCount('1')
    setPurchaseError(null)
  }

  function handlePayCardInvoice(card: CreditCard, amount: number) {
    if (accounts.length === 0 || !resolvedPaymentAccountId) {
      setPaymentError(
        'Cadastre uma conta em Contas & Extrato antes de registrar o pagamento da fatura.',
      )
      return
    }

    if (amount <= 0) {
      setPaymentError('Não há valor em aberto nesta fatura para pagar.')
      return
    }

    onPayInvoice({
      card,
      billingMonth: selectedMonth,
      amount,
      accountId: resolvedPaymentAccountId,
      paidAt: paymentDate || getTodayISO(),
    })
    setPaymentError(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Cartões &amp; Crediários
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compras à vista ou parceladas (X/N) projetadas por mês de fatura em
            regime de caixa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="cards-month-filter"
              className="text-xs font-medium text-slate-600"
            >
              Fatura de:
            </label>
            <input
              id="cards-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Total faturas ({selectedMonth})
            </p>
            <p className="text-sm font-semibold text-indigo-600 tabular-nums">
              {formatBRL(totalInvoicesMonth)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAddCardSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Cadastrar cartão ou crediário
          </h3>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="card-name"
                className="block text-xs font-medium text-slate-700"
              >
                Nome
              </label>
              <input
                id="card-name"
                type="text"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="Ex.: Nubank, Crediário Loja"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="card-kind"
                className="block text-xs font-medium text-slate-700"
              >
                Modalidade
              </label>
              <select
                id="card-kind"
                value={cardKind}
                onChange={(e) =>
                  setCardKind(e.target.value as CreditInstrumentKind)
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              >
                <option value="credit_card">Cartão de Crédito</option>
                <option value="store_credit">Crediário</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="card-closing-day"
                  className="block text-xs font-medium text-slate-700"
                >
                  Fechamento
                </label>
                <input
                  id="card-closing-day"
                  type="number"
                  min={1}
                  max={31}
                  value={closingDay}
                  onChange={(e) => setClosingDay(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label
                  htmlFor="card-due-day"
                  className="block text-xs font-medium text-slate-700"
                >
                  Vencimento
                </label>
                <input
                  id="card-due-day"
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </div>
            </div>
          </div>

          {cardError && (
            <p className="mt-3 text-xs font-medium text-rose-600">
              {cardError}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Adicionar cartão
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddPurchaseSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Lançar compra (à vista ou parcelada)
          </h3>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="purchase-card"
                className="block text-xs font-medium text-slate-700"
              >
                Cartão / Crediário
              </label>
              <select
                id="purchase-card"
                value={resolvedPurchaseCardId}
                onChange={(e) => handlePurchaseCardChange(e.target.value)}
                disabled={cards.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 disabled:bg-slate-100"
              >
                {cards.length === 0 ? (
                  <option value="">Cadastre um cartão</option>
                ) : (
                  cards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchase-description"
                className="block text-xs font-medium text-slate-700"
              >
                Descrição
              </label>
              <input
                id="purchase-description"
                type="text"
                value={purchaseDescription}
                onChange={(e) => setPurchaseDescription(e.target.value)}
                placeholder="Ex.: Supermercado, Notebook"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Valor total (R$)
              </label>
              <input
                id="purchase-amount"
                type="text"
                inputMode="decimal"
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
                placeholder="0,00"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-installments"
                className="block text-xs font-medium text-slate-700"
              >
                Parcelas (1 = à vista)
              </label>
              <input
                id="purchase-installments"
                type="number"
                min={1}
                max={60}
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-date"
                className="block text-xs font-medium text-slate-700"
              >
                Data da compra
              </label>
              <input
                id="purchase-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => handlePurchaseDateChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-first-month"
                className="block text-xs font-medium text-slate-700"
              >
                1ª fatura (competência)
              </label>
              <input
                id="purchase-first-month"
                type="month"
                value={firstBillingMonth}
                onChange={(e) => setFirstBillingMonth(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="purchase-category"
                className="block text-xs font-medium text-slate-700"
              >
                Categoria
              </label>
              <input
                id="purchase-category"
                type="text"
                value={purchaseCategory}
                onChange={(e) => setPurchaseCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>
          </div>

          {purchaseError && (
            <p className="mt-3 text-xs font-medium text-rose-600">
              {purchaseError}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={cards.length === 0}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Registrar compra
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Faturas de {selectedMonth}
            </h3>
            <p className="text-xs text-slate-500">
              Selecione a conta e a data para registrar o pagamento da fatura no
              extrato.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Conta para pagamento da fatura"
              value={resolvedPaymentAccountId}
              onChange={(e) => setPaymentAccountId(e.target.value)}
              disabled={accounts.length === 0}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 disabled:bg-slate-100"
            >
              {accounts.length === 0 ? (
                <option value="">Sem conta cadastrada</option>
              ) : (
                accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    Pagar com: {account.name}
                  </option>
                ))
              )}
            </select>

            <input
              aria-label="Data do pagamento da fatura"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
          </div>
        </div>

        {paymentError && (
          <p className="mt-3 text-xs font-medium text-rose-600">
            {paymentError}
          </p>
        )}

        {cards.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Nenhum cartão ou crediário cadastrado ainda.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {cards.map((card) => {
              const invoice = invoices.find((item) => item.cardId === card.id)
              const total = invoice?.totalAmount ?? 0
              const installments = invoice?.installments ?? []
              const marker = getCardInvoiceMarker(card.id, selectedMonth)
              const isPaid = paidMarkers.has(marker)

              return (
                <div
                  key={card.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {card.name}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
                          {KIND_LABELS[card.kind]}
                        </span>
                        {isPaid && (
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            Fatura paga
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        Fecha dia {card.closingDay} · Vence dia {card.dueDay}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <span className="mr-2 text-base font-semibold text-slate-900 tabular-nums">
                        {formatBRL(total)}
                      </span>
                      <button
                        type="button"
                        disabled={total <= 0 || isPaid}
                        onClick={() => handlePayCardInvoice(card, total)}
                        className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {isPaid
                          ? 'Pagamento registrado'
                          : 'Registrar pagamento da fatura'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        className="rounded-md border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>

                  {installments.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Nenhuma parcela prevista para {selectedMonth}.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                      {installments.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-2 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-slate-900">
                                {item.description}
                              </span>
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-600 tabular-nums">
                                {item.label}
                              </span>
                              <span className="text-slate-500 tabular-nums">
                                {item.remainingInstallments === 0
                                  ? 'Última parcela'
                                  : `Restam ${item.remainingInstallments}`}
                              </span>
                            </div>
                            <p className="mt-0.5 text-slate-500 tabular-nums">
                              Compra em {item.purchaseDate} · {item.category}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {formatBRL(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeletePurchase(item.purchaseId)}
                              className="text-rose-600 hover:underline"
                            >
                              Excluir compra
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
