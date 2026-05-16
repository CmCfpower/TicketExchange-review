import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { adminApi, AdminDispute } from '@/api/admin'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { cn, formatDate } from '@/lib/utils'

const REASON_LABELS = {
  not_scanned: 'Не прошёл на входе',
  wrong_event: 'Неверное мероприятие',
  not_delivered: 'Не передан',
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Открыт',
  under_review: 'На рассмотрении',
  resolved_buyer: 'Решено: покупатель',
  resolved_seller: 'Решено: продавец',
  closed: 'Закрыт',
}

const STATUS_COLORS: Record<string, string> = {
  open: 'text-danger bg-danger/10',
  under_review: 'text-warning bg-warning/10',
  resolved_buyer: 'text-success bg-success/10',
  resolved_seller: 'text-success bg-success/10',
  closed: 'text-neutral-500 bg-neutral-100',
}

function DisputesContent() {
  const navigate = useNavigate()
  const [disputes, setDisputes] = useState<AdminDispute[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    adminApi.getDisputes(statusFilter ? { status: statusFilter } : undefined)
      .then(setDisputes)
      .finally(() => setLoading(false))
  }, [statusFilter])

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Арбитраж</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
        >
          <option value="">Все статусы</option>
          <option value="open">Открытые</option>
          <option value="under_review">На рассмотрении</option>
          <option value="resolved_buyer">Решено: покупатель</option>
          <option value="resolved_seller">Решено: продавец</option>
        </select>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {['ID', 'Покупатель', 'Продавец', 'Основание', 'Создан', 'Дедлайн', 'Статус'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {disputes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-neutral-400">
                    Споров нет
                  </td>
                </tr>
              ) : disputes.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => navigate(`/admin/disputes/${d.id}`)}
                  className="cursor-pointer border-b border-neutral-100 last:border-0 hover:bg-neutral-50"
                >
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500">{d.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-neutral-800">{d.buyer.name}</td>
                  <td className="px-4 py-3 text-neutral-800">{d.seller.name}</td>
                  <td className="px-4 py-3 text-neutral-600">{REASON_LABELS[d.reason]}</td>
                  <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">{formatDate(new Date(d.createdAt))}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={cn(
                      'text-xs font-medium',
                      new Date(d.deadline) < new Date() ? 'text-danger' : 'text-neutral-600',
                    )}>
                      {formatDate(new Date(d.deadline))}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS_COLORS[d.status])}>
                      {STATUS_LABELS[d.status]}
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

export default function DisputesPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <DisputesContent />
      </AdminLayout>
    </AdminRoute>
  )
}
