import { useMemo, useState, type FormEvent } from 'react'
import {
  addMonths,
  fromCents,
  getMonthlyInvoicesByCard,
  suggestFirstBillingMonth,
  sumMonthlyCardInvoices,
  toCents,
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
  onUpdateCard: (
    id: string,
    input: Omit<CreditCard, 'id' | 'createdAt'>,
  ) => void
  onDeleteCard: (id: string) => void
  onAddPurchase: (input: Omit<InstallmentPurchase, 'id' | 'createdAt'>) => void
  onUpdatePurchase: (
    id: string,
    input: Omit<InstallmentPurchase, 'id' | 'createdAt'>,
  ) => void
  onDeletePurchase: (id: string) => void
  onRenameCategory: (oldCategory: string, newCategory: string) => void
  onDeleteCategory: (category: string) => void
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

const DEFAULT_PURCHASE_CATEGORIES = [
  'Compras',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Lazer',
  'Casa',
  'Assinaturas',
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

function formatDateBR(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}-${month}-${year.slice(-2)}`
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
  onUpdateCard,
  onDeleteCard,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
  onRenameCategory,
  onDeleteCategory,
  onPayInvoice,
}: CardsPanelProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO)

  // Formulário de cartão/crediário
  const [editingCardId, setEditingCardId] = useState<string | null>(null)
  const [cardName, setCardName] = useState('')
  const [cardKind, setCardKind] = useState<CreditInstrumentKind>('credit_card')
  const [closingDay, setClosingDay] = useState('10')
  const [dueDay, setDueDay] = useState('17')
  const [cardError, setCardError] = useState<string | null>(null)

  // Modais de gerenciamento (cartões e categorias)
  const [isCardsModalOpen, setIsCardsModalOpen] = useState(false)
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false)
  const [modalEditingCardId, setModalEditingCardId] = useState<string | null>(
    null,
  )
  const [modalCardName, setModalCardName] = useState('')
  const [modalCardKind, setModalCardKind] =
    useState<CreditInstrumentKind>('credit_card')
  const [modalClosingDay, setModalClosingDay] = useState('10')
  const [modalDueDay, setModalDueDay] = useState('17')
  const [modalCardError, setModalCardError] = useState<string | null>(null)

  // Gerenciamento de categorias
  const [editingCategory, setEditingCategory] = useState<string | null>(null)
  const [categoryDraft, setCategoryDraft] = useState('')
  const [categoryError, setCategoryError] = useState<string | null>(null)

  // Formulário de compra
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(
    null,
  )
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

  const availableCategories = useMemo(() => {
    const seen = new Map<string, string>()
    for (const item of DEFAULT_PURCHASE_CATEGORIES) {
      seen.set(item.toLocaleLowerCase('pt-BR'), item)
    }
    for (const purchase of purchases) {
      const trimmed = purchase.category.trim()
      if (!trimmed) continue
      const key = trimmed.toLocaleLowerCase('pt-BR')
      if (!seen.has(key)) {
        seen.set(key, trimmed)
      }
    }
    return Array.from(seen.values()).sort((a, b) =>
      a.localeCompare(b, 'pt-BR'),
    )
  }, [purchases])

  const usedCategories = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>()
    for (const purchase of purchases) {
      const trimmed = purchase.category.trim()
      if (!trimmed) continue
      const key = trimmed.toLocaleLowerCase('pt-BR')
      const existing = counts.get(key)
      if (existing) {
        existing.count += 1
      } else {
        counts.set(key, { name: trimmed, count: 1 })
      }
    }
    return Array.from(counts.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR'),
    )
  }, [purchases])

  const purchaseCountsByCard = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const purchase of purchases) {
      counts[purchase.cardId] = (counts[purchase.cardId] ?? 0) + 1
    }
    return counts
  }, [purchases])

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

  function resetCardForm() {
    setEditingCardId(null)
    setCardName('')
    setCardKind('credit_card')
    setClosingDay('10')
    setDueDay('17')
    setCardError(null)
  }

  function handleDeleteCardWithReset(cardId: string) {
    if (editingCardId === cardId) {
      resetCardForm()
    }
    onDeleteCard(cardId)
  }

  function handleCardSubmit(event: FormEvent<HTMLFormElement>) {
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

    const payload = {
      name: trimmedName,
      kind: cardKind,
      closingDay: closing,
      dueDay: due,
    }

    if (editingCardId) {
      onUpdateCard(editingCardId, payload)
    } else {
      onAddCard(payload)
    }

    resetCardForm()
  }

  function handleStartEditCategory(categoryName: string) {
    setEditingCategory(categoryName)
    setCategoryDraft(categoryName)
    setCategoryError(null)
  }

  function handleSaveCategory(oldCategory: string) {
    const trimmed = categoryDraft.trim()
    if (!trimmed) {
      setCategoryError('Informe um nome válido para a categoria.')
      return
    }
    onRenameCategory(oldCategory, trimmed)
    if (
      purchaseCategory.trim().toLocaleLowerCase('pt-BR') ===
      oldCategory.toLocaleLowerCase('pt-BR')
    ) {
      setPurchaseCategory(trimmed)
    }
    setEditingCategory(null)
    setCategoryDraft('')
    setCategoryError(null)
  }

  function handleDeleteCategoryAction(categoryName: string) {
    onDeleteCategory(categoryName)
    if (editingCategory === categoryName) {
      setEditingCategory(null)
      setCategoryDraft('')
    }
    if (
      purchaseCategory.trim().toLocaleLowerCase('pt-BR') ===
      categoryName.toLocaleLowerCase('pt-BR')
    ) {
      setPurchaseCategory('')
    }
    setCategoryError(null)
  }

  function handleStartModalEditCard(card: CreditCard) {
    setModalEditingCardId(card.id)
    setModalCardName(card.name)
    setModalCardKind(card.kind)
    setModalClosingDay(String(card.closingDay))
    setModalDueDay(String(card.dueDay))
    setModalCardError(null)
  }

  function handleSaveModalCard(cardId: string) {
    const trimmedName = modalCardName.trim()
    if (!trimmedName) {
      setModalCardError('Informe o nome do cartão ou crediário.')
      return
    }

    const closing = Number(modalClosingDay)
    const due = Number(modalDueDay)
    if (
      !Number.isInteger(closing) ||
      closing < 1 ||
      closing > 31 ||
      !Number.isInteger(due) ||
      due < 1 ||
      due > 31
    ) {
      setModalCardError('Informe dias de fechamento e vencimento entre 1 e 31.')
      return
    }

    onUpdateCard(cardId, {
      name: trimmedName,
      kind: modalCardKind,
      closingDay: closing,
      dueDay: due,
    })
    setModalEditingCardId(null)
    setModalCardError(null)
  }

  function handleDeleteModalCard(cardId: string) {
    if (modalEditingCardId === cardId) {
      setModalEditingCardId(null)
      setModalCardError(null)
    }
    handleDeleteCardWithReset(cardId)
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

  function resetPurchaseForm() {
    setEditingPurchaseId(null)
    setPurchaseDescription('')
    setPurchaseAmount('')
    setInstallmentsCount('1')
    setPurchaseDate(getTodayISO())
    setFirstBillingMonth(getCurrentMonthISO())
    setPurchaseCategory('Compras')
    setPurchaseError(null)
  }

  function handleStartEditPurchase(purchaseId: string) {
    const purchase = purchases.find((item) => item.id === purchaseId)
    if (!purchase) return
    setEditingPurchaseId(purchase.id)
    setPurchaseCardId(purchase.cardId)
    setPurchaseDescription(purchase.description)
    setPurchaseAmount(String(purchase.totalAmount))
    setInstallmentsCount(String(purchase.installmentsCount))
    setPurchaseDate(purchase.purchaseDate)
    setFirstBillingMonth(purchase.firstBillingMonth)
    setPurchaseCategory(purchase.category)
    setPurchaseError(null)
  }

  function handleDeletePurchaseWithReset(purchaseId: string) {
    if (editingPurchaseId === purchaseId) {
      resetPurchaseForm()
    }
    onDeletePurchase(purchaseId)
  }

  function handlePurchaseSubmit(event: FormEvent<HTMLFormElement>) {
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

    const roundedTotal = fromCents(toCents(parsedTotal))
    const installmentAmount = fromCents(
      Math.round(toCents(roundedTotal) / parsedInstallments),
    )

    const payload: Omit<InstallmentPurchase, 'id' | 'createdAt'> = {
      cardId: resolvedPurchaseCardId,
      description: trimmedDescription,
      totalAmount: roundedTotal,
      installmentsCount: parsedInstallments,
      installmentAmount,
      purchaseDate,
      firstBillingMonth,
      category: purchaseCategory.trim() || 'Compras',
    }

    if (editingPurchaseId) {
      onUpdatePurchase(editingPurchaseId, payload)
    } else {
      onAddPurchase(payload)
    }

    resetPurchaseForm()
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
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalEditingCardId(null)
                setModalCardError(null)
                setIsCardsModalOpen(true)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Gerenciar cartões ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null)
                setCategoryError(null)
                setIsCategoriesModalOpen(true)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Editar categorias ({usedCategories.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="cards-month-filter"
              className="mr-1 text-xs font-medium text-slate-600"
            >
              Fatura de:
            </label>
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => setSelectedMonth((prev) => addMonths(prev, -1))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              &larr;
            </button>
            <input
              id="cards-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => setSelectedMonth((prev) => addMonths(prev, 1))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              &rarr;
            </button>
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
          onSubmit={handleCardSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingCardId
                ? 'Editar cartão ou crediário'
                : 'Cadastrar cartão ou crediário'}
            </h3>
            {editingCardId && (
              <button
                type="button"
                onClick={resetCardForm}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancelar edição
              </button>
            )}
          </div>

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
              {editingCardId ? 'Salvar alterações' : 'Adicionar cartão'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handlePurchaseSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingPurchaseId
                ? 'Editar compra'
                : 'Lançar compra (à vista ou parcelada)'}
            </h3>
            {editingPurchaseId && (
              <button
                type="button"
                onClick={resetPurchaseForm}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancelar edição
              </button>
            )}
          </div>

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
              <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                <input
                  id="purchase-category"
                  type="text"
                  list="purchase-categories-list"
                  value={purchaseCategory}
                  onChange={(e) => setPurchaseCategory(e.target.value)}
                  placeholder="Digite uma nova ou escolha ao lado"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
                <datalist id="purchase-categories-list">
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
                <select
                  aria-label="Selecionar categoria salva"
                  value={
                    availableCategories.includes(purchaseCategory)
                      ? purchaseCategory
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setPurchaseCategory(e.target.value)
                    }
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 sm:w-48"
                >
                  <option value="">Categorias salvas...</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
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
              {editingPurchaseId ? 'Salvar alterações' : 'Registrar compra'}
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
                              Compra em {formatDateBR(item.purchaseDate)} ·{' '}
                              {item.category || 'Sem categoria'}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {formatBRL(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleStartEditPurchase(item.purchaseId)
                              }
                              className="text-indigo-600 hover:underline"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeletePurchaseWithReset(item.purchaseId)
                              }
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

      {isCardsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cards-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3
                id="cards-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Cartões e crediários cadastrados ({cards.length})
              </h3>
              <button
                type="button"
                onClick={() => setIsCardsModalOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Fechar
              </button>
            </div>

            {modalCardError && (
              <p className="mt-3 text-xs font-medium text-rose-600">
                {modalCardError}
              </p>
            )}

            {cards.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Nenhum cartão ou crediário cadastrado ainda.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200">
                {cards.map((card) => {
                  const isEditing = modalEditingCardId === card.id
                  return (
                    <li key={card.id} className="py-3">
                      {isEditing ? (
                        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-medium text-slate-700">
                                Nome
                              </label>
                              <input
                                type="text"
                                value={modalCardName}
                                onChange={(e) =>
                                  setModalCardName(e.target.value)
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-700">
                                Modalidade
                              </label>
                              <select
                                value={modalCardKind}
                                onChange={(e) =>
                                  setModalCardKind(
                                    e.target.value as CreditInstrumentKind,
                                  )
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                              >
                                <option value="credit_card">
                                  Cartão de Crédito
                                </option>
                                <option value="store_credit">Crediário</option>
                              </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-xs font-medium text-slate-700">
                                  Fechamento
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={31}
                                  value={modalClosingDay}
                                  onChange={(e) =>
                                    setModalClosingDay(e.target.value)
                                  }
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-slate-700">
                                  Vencimento
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={31}
                                  value={modalDueDay}
                                  onChange={(e) =>
                                    setModalDueDay(e.target.value)
                                  }
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalEditingCardId(null)
                                setModalCardError(null)
                              }}
                              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveModalCard(card.id)}
                              className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                            >
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-slate-900">
                                {card.name}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                {KIND_LABELS[card.kind]}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                              Fecha dia {card.closingDay} · Vence dia{' '}
                              {card.dueDay} ·{' '}
                              {purchaseCountsByCard[card.id] ?? 0} compra(s)
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStartModalEditCard(card)}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteModalCard(card.id)}
                              className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {isCategoriesModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="categories-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3
                  id="categories-modal-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Editar categorias ({usedCategories.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Renomeie ou exclua categorias das compras já lançadas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoriesModalOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Fechar
              </button>
            </div>

            {categoryError && (
              <p className="mt-3 text-xs font-medium text-rose-600">
                {categoryError}
              </p>
            )}

            {usedCategories.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Nenhuma categoria utilizada em compras ainda.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200">
                {usedCategories.map((cat) => {
                  const isEditing = editingCategory === cat.name
                  return (
                    <li
                      key={cat.name}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={categoryDraft}
                            onChange={(e) => setCategoryDraft(e.target.value)}
                            aria-label={`Novo nome para ${cat.name}`}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveCategory(cat.name)}
                            className="rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategory(null)
                              setCategoryError(null)
                            }}
                            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900">
                              {cat.name}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 tabular-nums">
                              {cat.count} compra(s)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStartEditCategory(cat.name)}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteCategoryAction(cat.name)
                              }
                              className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              Excluir
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
