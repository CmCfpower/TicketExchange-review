import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { transactionsApi } from '@/api/transactions'
import { Transaction } from '@/api/types'
import { Button, StatusBadge, CountdownTimer, EscrowTimeline, useToast } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { formatPrice, formatDate } from '@/lib/utils'

function PurchaseCard({ tx, onRefresh }: { tx: Transaction; onRefresh: () => void }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [confirming, setConfirming] = useState(false)
  const [openingTicket, setOpeningTicket] = useState(false)

  const handleConfirm = async () => {
    setConfirming(true)
    try {
      await transactionsApi.confirmDelivery(tx.id)
      toast({ type: 'success', message: 'Получение подтверждено!' })
      onRefresh()
    } catch {
      toast({ type: 'error', message: 'Не удалось подтвердить. Попробуйте снова.' })
    } finally {
      setConfirming(false)
    }
  }

  const handleOpenTicket = async () => {
    setOpeningTicket(true)
    try {
      const { url } = await transactionsApi.getTicketUrl(tx.id)
      window.open(url, '_blank', 'noopener')
    } catch {
      toast({ type: 'error', message: 'Не удалось получить ссылку на билет.' })
    } finally {
      setOpeningTicket(false)
    }
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="font-semibold text-neutral-900 truncate">{tx.listing.title}</p>
          <p className="text-xs text-neutral-500 mt-0.5">
            {formatDate(new Date(tx.listing.eventDate))} · {tx.listing.venue}
          </p>
        </div>
        <StatusBadge status={tx.status} />
      </div>

      <div className="mb-3 flex items-center justify-between border-t border-neutral-100 pt-3">
        <span className="text-sm text-neutral-500">Итого</span>
        <span className="font-semibold text-neutral-900">{formatPrice(tx.total)}</span>
      </div>

      {/* Status-specific actions */}
      {tx.status === 'escrow' && (
        <p className="text-sm text-neutral-500">
          Ожидайте — продавец передаёт билет
        </p>
      )}

      {tx.status === 'delivered' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-neutral-700">Подтвердите получение</p>
            {tx.deliveryDeadline && (
              <CountdownTimer deadline={tx.deliveryDeadline} onExpire={onRefresh} />
            )}
          </div>
          <p className="text-xs text-neutral-400">
            Если не подтвердите вручную, произойдёт автоподтверждение по истечении таймера
          </p>
          <div className="flex gap-2 mt-1">
            <Button variant="primary" size="sm" loading={confirming} onClick={handleConfirm} className="flex-1">
              Подтвердить получение
            </Button>
            <Button variant="secondary" size="sm" onClick={handleOpenTicket} loading={openingTicket}>
              Открыть билет
            </Button>
          </div>
        </div>
      )}

      {(tx.status === 'confirmed' || tx.status === 'completed') && (
        <div className="flex gap-2">
          <Button variant="primary" size="sm" loading={openingTicket} onClick={handleOpenTicket} className="flex-1">
            Открыть билет
          </Button>
          {tx.status === 'confirmed' && tx.claimsWindowEnd && new Date(tx.claimsWindowEnd) > new Date() && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/account/dispute/${tx.id}`)}
            >
              Претензия
            </Button>
          )}
        </div>
      )}

      {tx.status === 'disputed' && (
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-warning animate-pulse" />
          <p className="text-sm text-warning font-medium">Рассматривается претензия</p>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => navigate(`/account/dispute/${tx.id}`)}>
            Подробнее
          </Button>
        </div>
      )}

      {tx.status === 'refunded' && (
        <p className="text-sm text-success font-medium">Средства возвращены</p>
      )}
    </div>
  )
}

function PurchasesContent() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = () => {
    setLoading(true)
    transactionsApi.getMyPurchases()
      .then(setTransactions)
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetch() }, [])

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <ShoppingBag size={40} className="text-neutral-300" />
        <p className="text-lg font-semibold text-neutral-700">Покупок пока нет</p>
        <p className="text-sm text-neutral-500">Найдите билеты в каталоге</p>
        <Button variant="primary" size="md" onClick={() => window.location.href = '/'}>
          В каталог
        </Button>
      </div>
    )
  }

  // Split by active / completed
  const active = transactions.filter((t) => !['completed', 'refunded'].includes(t.status))
  const history = transactions.filter((t) => ['completed', 'refunded'].includes(t.status))

  return (
    <div className="flex flex-col gap-6">
      {active.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Активные
          </h2>
          <div className="flex flex-col gap-3">
            {active.map((tx) => (
              <PurchaseCard key={tx.id} tx={tx} onRefresh={fetch} />
            ))}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">
            История
          </h2>
          <div className="flex flex-col gap-3">
            {history.map((tx) => (
              <PurchaseCard key={tx.id} tx={tx} onRefresh={fetch} />
            ))}
          </div>
        </section>
      )}

      {/* Escrow explanation for active deals */}
      {active.length > 0 && (
        <EscrowTimeline status={active[0].status} />
      )}
    </div>
  )
}

export default function PurchasesPage() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-6 text-2xl font-bold text-neutral-900">Мои покупки</h1>
          <PurchasesContent />
        </div>
      </PageLayout>
    </ProtectedRoute>
  )
}
