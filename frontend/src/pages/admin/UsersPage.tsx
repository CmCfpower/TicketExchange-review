import { useState } from 'react'
import { Search, ShieldOff, ShieldCheck } from 'lucide-react'
import { adminApi, AdminUser } from '@/api/admin'
import { Button, useToast } from '@/components/ui'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { formatDate, formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'

const KYC_LABELS: Record<string, string> = {
  none: 'Не верифицирован',
  buyer_basic: 'Покупатель',
  seller_basic: 'Продавец',
  seller_full: 'Продавец (полный)',
}

function UserCard({
  user,
  onRefresh,
}: {
  user: AdminUser
  onRefresh: () => void
}) {
  const { toast } = useToast()
  const [blockReason, setBlockReason] = useState('')
  const [showBlockForm, setShowBlockForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleBlock = async () => {
    if (!blockReason.trim()) {
      toast({ type: 'error', message: 'Укажите причину блокировки' })
      return
    }
    setSubmitting(true)
    try {
      await adminApi.blockUser(user.id, blockReason)
      toast({ type: 'success', message: 'Пользователь заблокирован' })
      onRefresh()
    } catch {
      toast({ type: 'error', message: 'Ошибка блокировки' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleUnblock = async () => {
    setSubmitting(true)
    try {
      await adminApi.unblockUser(user.id)
      toast({ type: 'success', message: 'Пользователь разблокирован' })
      onRefresh()
    } catch {
      toast({ type: 'error', message: 'Ошибка разблокировки' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cn(
      'rounded-xl border bg-white p-5',
      user.blocked ? 'border-danger/30' : 'border-neutral-200',
    )}>
      {/* Header */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold text-neutral-900">{user.name}</p>
            {user.blocked && (
              <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger">
                Заблокирован
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-500">{user.phone}</p>
          {user.email && <p className="text-xs text-neutral-400">{user.email}</p>}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-xs text-neutral-500">{KYC_LABELS[user.kycStatus] ?? user.kycStatus}</span>
          <span className="font-mono text-[10px] text-neutral-400">****-****12</span>
          {user.disputeCount > 0 && (
            <span className="text-xs font-medium text-warning">⚠ {user.disputeCount} споров</span>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      {user.recentTransactions.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
            Последние транзакции
          </p>
          <div className="flex flex-col gap-1">
            {user.recentTransactions.slice(0, 5).map((tx) => (
              <div key={tx.id} className="flex items-center justify-between text-xs">
                <span className="truncate text-neutral-600 max-w-[200px]">{tx.listing.title}</span>
                <div className="flex items-center gap-2">
                  <span className="text-neutral-500">{formatPrice(tx.amount)}</span>
                  <span className="text-neutral-400">{formatDate(new Date(tx.createdAt))}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Block / Unblock */}
      {user.blocked ? (
        <div>
          {user.blockedReason && (
            <p className="mb-2 text-xs text-neutral-500">
              Причина: {user.blockedReason}
            </p>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={submitting}
            onClick={handleUnblock}
          >
            <ShieldCheck size={14} />
            Разблокировать
          </Button>
        </div>
      ) : (
        <div>
          {showBlockForm ? (
            <div className="flex flex-col gap-2">
              <input
                type="text"
                placeholder="Причина блокировки..."
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-sm focus:border-danger focus:outline-none"
              />
              <div className="flex gap-2">
                <Button variant="danger" size="sm" loading={submitting} onClick={handleBlock}>
                  Заблокировать
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowBlockForm(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowBlockForm(true)}
              className="text-danger hover:bg-danger/5"
            >
              <ShieldOff size={14} />
              Заблокировать
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function UsersContent() {
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const search = async () => {
    if (!query.trim()) return
    setLoading(true)
    setSearched(true)
    adminApi.searchUsers(query)
      .then(setUsers)
      .finally(() => setLoading(false))
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-neutral-900">Пользователи</h1>

      <div className="mb-6 flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Телефон (+7...) или email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
            className="w-full rounded-xl border border-neutral-200 py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <Button variant="primary" size="md" loading={loading} onClick={search}>
          Найти
        </Button>
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : searched && users.length === 0 ? (
        <p className="text-center text-sm text-neutral-400 py-10">Пользователи не найдены</p>
      ) : (
        <div className="flex flex-col gap-4">
          {users.map((u) => (
            <UserCard key={u.id} user={u} onRefresh={() => search()} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function UsersPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <UsersContent />
      </AdminLayout>
    </AdminRoute>
  )
}
