import { useEffect, useState, useCallback } from 'react'
import { Wrench } from 'lucide-react'
import { adminApi, AdminTransaction } from '@/api/admin'
import { Button, StatusBadge, useToast } from '@/components/ui'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { formatPrice, formatDate } from '@/lib/utils'

const STATUSES = ['', 'pending', 'escrow', 'delivered', 'confirmed', 'completed', 'disputed', 'refunded']
const STATUS_LABELS: Record<string, string> = {
  '': 'Все', pending: 'Pending', escrow: 'Escrow', delivered: 'Delivered',
  confirmed: 'Confirmed', completed: 'Completed', disputed: 'Disputed', refunded: 'Refunded',
}

function TransactionsContent() {
  const { toast } = useToast()
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [payingOut, setPayingOut] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    adminApi.getTransactions({
      status: status || undefined,
      from: from || undefined,
      to: to || undefined,
    })
      .then(setTransactions)
      .finally(() => setLoading(false))
  }, [status, from, to])

  useEffect(() => { load() }, [load])

  const handleManualPayout = async (id: string) => {
    setPayingOut(id)
    try {
      await adminApi.manualPayout(id)
      toast({ type: 'success', message: 'Ручная выплата инициирована' })
      load()
    } catch {
      toast({ type: 'error', message: 'Ошибка ручной выплаты' })
    } finally {
      setPayingOut(null)
    }
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-neutral-900">Транзакции</h1>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
        >
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {['ID', 'Покупатель', 'Продавец', 'Товар', 'Сумма', 'Создан', 'Статус', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-neutral-400">Нет транзакций</td>
                </tr>
              ) : transactions.map((tx) => (
                <tr key={tx.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                  <td className="px-4 py-3 font-mono text-xs text-neutral-400">{tx.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-neutral-700">{tx.buyer.name}</td>
                  <td className="px-4 py-3 text-neutral-700">{tx.seller.name}</td>
                  <td className="px-4 py-3 max-w-[160px]">
                    <p className="truncate text-neutral-800">{tx.listing.title}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-neutral-900">{formatPrice(tx.amount)}</td>
                  <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">{formatDate(new Date(tx.createdAt))}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={tx.status as any} />
                  </td>
                  <td className="px-4 py-3">
                    {tx.status === 'confirmed' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={payingOut === tx.id}
                        onClick={() => handleManualPayout(tx.id)}
                        title="Ручная выплата"
                      >
                        <Wrench size={14} className="text-warning" />
                      </Button>
                    )}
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

export default function TransactionsAdminPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <TransactionsContent />
      </AdminLayout>
    </AdminRoute>
  )
}
