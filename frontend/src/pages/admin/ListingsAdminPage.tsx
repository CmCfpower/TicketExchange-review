import { useEffect, useState } from 'react'
import { Search, Trash2 } from 'lucide-react'
import { adminApi, AdminListing } from '@/api/admin'
import { Button, StatusBadge, useToast } from '@/components/ui'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { formatPrice, formatDate } from '@/lib/utils'

function ListingsContent() {
  const { toast } = useToast()
  const [query, setQuery] = useState('')
  const [listings, setListings] = useState<AdminListing[]>([])
  const [loading, setLoading] = useState(true)
  const [removeTarget, setRemoveTarget] = useState<string | null>(null)
  const [removeReason, setRemoveReason] = useState('')
  const [removing, setRemoving] = useState(false)

  const load = (q?: string) => {
    setLoading(true)
    adminApi.getListings(q ? { query: q } : undefined)
      .then(setListings)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleRemove = async () => {
    if (!removeTarget || !removeReason.trim()) {
      toast({ type: 'error', message: 'Укажите причину снятия' })
      return
    }
    setRemoving(true)
    try {
      await adminApi.removeListing(removeTarget, removeReason)
      toast({ type: 'success', message: 'Объявление снято' })
      setRemoveTarget(null)
      setRemoveReason('')
      load(query)
    } catch {
      toast({ type: 'error', message: 'Ошибка снятия объявления' })
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-neutral-900">Объявления</h1>

      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="ID, продавец или хэш файла"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(query)}
            className="w-full rounded-xl border border-neutral-200 py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <Button variant="secondary" size="md" onClick={() => load(query)}>Поиск</Button>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {['Название', 'Продавец', 'Цена', 'Хэш файла', 'Создан', 'Статус', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-neutral-400">Нет объявлений</td>
                </tr>
              ) : listings.map((l) => (
                <tr key={l.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                  <td className="px-4 py-3 max-w-[180px]">
                    <p className="truncate font-medium text-neutral-800">{l.title}</p>
                  </td>
                  <td className="px-4 py-3 text-neutral-600">{l.seller.name}</td>
                  <td className="px-4 py-3 text-neutral-700">{formatPrice(l.price)}</td>
                  <td className="px-4 py-3">
                    <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-600">
                      {l.fileHash.slice(0, 12)}…
                    </code>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">{formatDate(new Date(l.createdAt))}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={l.status as any} />
                  </td>
                  <td className="px-4 py-3">
                    {l.status === 'active' && (
                      removeTarget === l.id ? (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            placeholder="Причина..."
                            value={removeReason}
                            onChange={(e) => setRemoveReason(e.target.value)}
                            className="w-32 rounded border border-neutral-200 px-2 py-1 text-xs focus:border-danger focus:outline-none"
                          />
                          <Button variant="danger" size="sm" loading={removing} onClick={handleRemove}>
                            OK
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setRemoveTarget(null)}>✕</Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:bg-danger/5"
                          onClick={() => setRemoveTarget(l.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )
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

export default function ListingsAdminPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <ListingsContent />
      </AdminLayout>
    </AdminRoute>
  )
}
