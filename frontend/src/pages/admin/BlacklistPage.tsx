import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { adminApi, BlacklistEntry } from '@/api/admin'
import { Button, Modal, FormField, useToast } from '@/components/ui'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { formatDate } from '@/lib/utils'
import { cn } from '@/lib/utils'

const TYPE_LABELS: Record<BlacklistEntry['type'], string> = {
  phone: 'Телефон',
  email: 'Email',
  card_hash: 'Карта (хэш)',
  file_hash: 'Файл (хэш)',
}

const TYPE_COLORS: Record<BlacklistEntry['type'], string> = {
  phone: 'bg-warning/10 text-warning',
  email: 'bg-primary/10 text-primary',
  card_hash: 'bg-danger/10 text-danger',
  file_hash: 'bg-neutral-100 text-neutral-600',
}

function BlacklistContent() {
  const { toast } = useToast()
  const [entries, setEntries] = useState<BlacklistEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Add form state
  const [type, setType] = useState<BlacklistEntry['type']>('phone')
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [adding, setAdding] = useState(false)

  const load = () => {
    adminApi.getBlacklist()
      .then(setEntries)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleAdd = async () => {
    if (!value.trim() || !reason.trim()) {
      toast({ type: 'error', message: 'Заполните все поля' })
      return
    }
    setAdding(true)
    try {
      await adminApi.addBlacklist({ type, value: value.trim(), reason: reason.trim() })
      toast({ type: 'success', message: 'Запись добавлена в blacklist' })
      setShowAdd(false)
      setValue('')
      setReason('')
      load()
    } catch {
      toast({ type: 'error', message: 'Ошибка добавления' })
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      await adminApi.removeBlacklist(id)
      toast({ type: 'success', message: 'Запись удалена' })
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch {
      toast({ type: 'error', message: 'Ошибка удаления' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Blacklist</h1>
        <Button variant="danger" size="sm" onClick={() => setShowAdd(true)}>
          <Plus size={16} />
          Добавить запись
        </Button>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full min-w-[600px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {['Тип', 'Значение', 'Причина', 'Добавлен', 'Кем', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-neutral-400">
                    Blacklist пуст
                  </td>
                </tr>
              ) : entries.map((e) => (
                <tr key={e.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', TYPE_COLORS[e.type])}>
                      {TYPE_LABELS[e.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs text-neutral-700">{e.value}</code>
                  </td>
                  <td className="px-4 py-3 max-w-[200px]">
                    <p className="truncate text-neutral-600">{e.reason}</p>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 whitespace-nowrap">
                    {formatDate(new Date(e.addedAt))}
                  </td>
                  <td className="px-4 py-3 text-neutral-500">{e.addedBy}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={deletingId === e.id}
                      onClick={() => handleDelete(e.id)}
                    >
                      <Trash2 size={14} className="text-danger" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Добавить в Blacklist">
        <div className="flex flex-col gap-4">
          <FormField label="Тип" required>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as BlacklistEntry['type'])}
              className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
            >
              {(Object.entries(TYPE_LABELS) as [BlacklistEntry['type'], string][]).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Значение"
            required
            hint={type === 'phone' ? '+7XXXXXXXXXX' : type === 'file_hash' ? 'SHA-256 хэш' : ''}
          >
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={type === 'phone' ? '+7...' : type === 'email' ? 'user@example.com' : 'Хэш...'}
              className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
            />
          </FormField>

          <FormField label="Причина" required>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Причина блокировки..."
              className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
            />
          </FormField>

          <div className="flex gap-3 pt-1">
            <Button variant="secondary" size="md" className="flex-1" onClick={() => setShowAdd(false)}>
              Отмена
            </Button>
            <Button variant="danger" size="md" className="flex-1" loading={adding} onClick={handleAdd}>
              Добавить
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default function BlacklistPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <BlacklistContent />
      </AdminLayout>
    </AdminRoute>
  )
}
