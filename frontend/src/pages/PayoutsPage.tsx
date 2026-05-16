import { useEffect, useState } from 'react'
import { Banknote } from 'lucide-react'
import { sellerApi, Payout } from '@/api/seller'
import { CountdownTimer } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { formatPrice, formatDate } from '@/lib/utils'
import { cn } from '@/lib/utils'

const PAYOUT_STATUS_LABELS: Record<Payout['status'], string> = {
  pending: 'Ожидает',
  paid: 'Выплачено',
  reserve_pending: 'Резерв удержан',
  reserve_paid: 'Резерв выплачен',
}

const PAYOUT_STATUS_COLORS: Record<Payout['status'], string> = {
  pending: 'text-warning',
  paid: 'text-success',
  reserve_pending: 'text-neutral-500',
  reserve_paid: 'text-success',
}

function PayoutsContent() {
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    sellerApi.getPayouts()
      .then(setPayouts)
      .finally(() => setLoading(false))
  }, [])

  const total85 = payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount85, 0)
  const total15 = payouts.filter((p) => p.status === 'reserve_paid').reduce((s, p) => s + p.reserve15, 0)

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-2 text-2xl font-bold text-neutral-900">Выплаты</h1>
      <p className="mb-6 text-sm text-neutral-500">
        85% — сразу после подтверждения получения. 15% — через 7 дней после мероприятия.
      </p>

      {/* Summary */}
      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500 mb-1">Выплачено (85%)</p>
          <p className="text-xl font-bold text-neutral-900">{formatPrice(total85)}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500 mb-1">Резерв получен (15%)</p>
          <p className="text-xl font-bold text-neutral-900">{formatPrice(total15)}</p>
        </div>
      </div>

      {payouts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Banknote size={40} className="text-neutral-300" />
          <p className="text-neutral-600">Выплат пока нет</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                <th className="px-4 py-3 text-left">Дата</th>
                <th className="px-4 py-3 text-left">Мероприятие</th>
                <th className="px-4 py-3 text-right">Сумма 85%</th>
                <th className="px-4 py-3 text-right">Резерв 15%</th>
                <th className="px-4 py-3 text-left">Статус</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p, i) => (
                <tr
                  key={p.id}
                  className={cn('border-b border-neutral-100 last:border-0', i % 2 === 0 ? 'bg-white' : 'bg-neutral-50/50')}
                >
                  <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">
                    {p.paidAt ? formatDate(new Date(p.paidAt)) : '—'}
                  </td>
                  <td className="px-4 py-3 text-neutral-800 max-w-[180px] truncate">
                    {p.listingTitle}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-neutral-900">
                    {formatPrice(p.amount85)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="font-medium text-neutral-900">{formatPrice(p.reserve15)}</span>
                      {p.status === 'reserve_pending' && (
                        <CountdownTimer deadline={p.reserveReleaseAt} className="text-[10px]" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs font-medium', PAYOUT_STATUS_COLORS[p.status])}>
                      {PAYOUT_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function PayoutsPage() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <PayoutsContent />
      </PageLayout>
    </ProtectedRoute>
  )
}
