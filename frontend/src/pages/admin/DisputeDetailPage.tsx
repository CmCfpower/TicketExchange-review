import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { CheckCircle, XCircle, Download } from 'lucide-react'
import { adminApi, AdminDispute, DisputeResolution } from '@/api/admin'
import { Button, useToast } from '@/components/ui'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { formatPrice, formatDate } from '@/lib/utils'
import { cn } from '@/lib/utils'

const REASON_LABELS = {
  not_scanned: 'Билет не прошёл на входе',
  wrong_event: 'Данные мероприятия не совпадают',
  not_delivered: 'Билет не был передан',
}

function HashVerify({ match }: { match: boolean }) {
  return (
    <div className={cn(
      'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium',
      match ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
    )}>
      {match
        ? <><CheckCircle size={16} /> Хэши совпадают — файл подлинный</>
        : <><XCircle size={16} /> Хэши НЕ совпадают — файл подменён</>
      }
    </div>
  )
}

function ResolutionPanel({
  disputeId,
  onResolved,
}: {
  disputeId: string
  onResolved: () => void
}) {
  const { toast } = useToast()
  const [decision, setDecision] = useState<DisputeResolution['decision']>('refund_buyer')
  const [comment, setComment] = useState('')
  const [partialAmount, setPartialAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleResolve = async () => {
    if (!comment.trim()) {
      toast({ type: 'error', message: 'Укажите комментарий к решению' })
      return
    }
    setSubmitting(true)
    try {
      await adminApi.resolveDispute(disputeId, {
        decision,
        comment,
        partialAmount: decision === 'partial_refund' ? Number(partialAmount) : undefined,
      })
      toast({ type: 'success', message: 'Решение принято' })
      onResolved()
    } catch {
      toast({ type: 'error', message: 'Ошибка при сохранении решения' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5">
      <p className="mb-4 text-sm font-semibold text-neutral-900">Принять решение</p>

      <div className="mb-4 flex flex-col gap-2">
        {([
          { value: 'refund_buyer', label: 'Возврат покупателю', variant: 'danger' },
          { value: 'reject_claim', label: 'Отказ в претензии', variant: 'primary' },
          { value: 'partial_refund', label: 'Частичный возврат', variant: 'secondary' },
        ] as const).map(({ value, label }) => (
          <label key={value} className="flex cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="decision"
              value={value}
              checked={decision === value}
              onChange={() => setDecision(value)}
              className="accent-primary"
            />
            <span className="text-sm text-neutral-700">{label}</span>
          </label>
        ))}
      </div>

      {decision === 'partial_refund' && (
        <div className="mb-3">
          <label className="mb-1 block text-xs font-medium text-neutral-600">Сумма частичного возврата (₽)</label>
          <input
            type="number"
            min={1}
            value={partialAmount}
            onChange={(e) => setPartialAmount(e.target.value)}
            placeholder="Введите сумму"
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>
      )}

      <div className="mb-4">
        <label className="mb-1 block text-xs font-medium text-neutral-600">Комментарий администратора *</label>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Обоснование решения..."
          className="w-full resize-none rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
        />
      </div>

      <Button
        variant={decision === 'refund_buyer' ? 'danger' : 'primary'}
        size="md"
        className="w-full"
        loading={submitting}
        onClick={handleResolve}
      >
        {decision === 'refund_buyer' ? 'Вернуть деньги покупателю' :
         decision === 'reject_claim' ? 'Отказать в претензии' :
         'Применить частичный возврат'}
      </Button>
    </div>
  )
}

function DisputeDetailContent({ id }: { id: string }) {
  const navigate = useNavigate()
  const [dispute, setDispute] = useState<AdminDispute | null>(null)
  const [loading, setLoading] = useState(true)

  const load = () => {
    adminApi.getDispute(id)
      .then(setDispute)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [id])

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!dispute) return <p className="text-sm text-neutral-500">Спор не найден</p>

  const isOpen = ['open', 'under_review'].includes(dispute.status)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/admin/disputes')} className="text-sm text-neutral-500 hover:text-neutral-900">
          ← Арбитраж
        </button>
        <h1 className="text-xl font-bold text-neutral-900">Спор #{dispute.id.slice(0, 8)}</h1>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-4">
          {/* Transaction summary */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Сделка</p>
            <p className="font-semibold text-neutral-900">{dispute.listing.title}</p>
            <p className="mt-1 text-sm text-neutral-500">
              Сумма: {formatPrice(dispute.totalAmount)} · Создан: {formatDate(new Date(dispute.createdAt))}
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              Основание: <span className="font-medium text-neutral-700">{REASON_LABELS[dispute.reason]}</span>
            </p>
          </div>

          {/* Buyer block */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Покупатель</p>
            <p className="text-sm font-medium text-neutral-800">{dispute.buyer.name}</p>
            <p className="text-xs text-neutral-500">{dispute.buyer.phone}</p>
            {dispute.buyer.disputeCount > 1 && (
              <p className="mt-1 text-xs text-warning font-medium">
                ⚠ {dispute.buyer.disputeCount} споров в истории
              </p>
            )}
            {dispute.buyerEvidence.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-xs font-medium text-neutral-600">Доказательства</p>
                <div className="flex flex-col gap-1">
                  {dispute.buyerEvidence.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener"
                      className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                    >
                      <Download size={12} />
                      Файл {i + 1}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Seller block */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Продавец</p>
            <p className="text-sm font-medium text-neutral-800">{dispute.seller.name}</p>
            <p className="text-xs text-neutral-500">{dispute.seller.phone}</p>
            {dispute.sellerResponse ? (
              <div className="mt-3">
                <p className="mb-1 text-xs font-medium text-neutral-600">Ответ продавца</p>
                <p className="rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">{dispute.sellerResponse}</p>
                {dispute.sellerFiles.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener"
                    className="mt-1 flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <Download size={12} /> Файл {i + 1}
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-neutral-400">Продавец ещё не ответил</p>
            )}
          </div>

          {/* Hash verification */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Проверка хэша файла</p>
            <div className="mb-3 flex flex-col gap-1 text-xs text-neutral-500">
              <div className="flex items-center justify-between">
                <span>Хэш при создании объявления:</span>
                <code className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-700">
                  {dispute.listing.fileHash.slice(0, 16)}…
                </code>
              </div>
              {dispute.deliveryReceipt && (
                <div className="flex items-center justify-between">
                  <span>Хэш при доставке:</span>
                  <code className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-700">
                    {dispute.deliveryReceipt.deliveredHash.slice(0, 16)}…
                  </code>
                </div>
              )}
            </div>

            {dispute.deliveryReceipt ? (
              <>
                <HashVerify match={dispute.deliveryReceipt.fileHashMatch} />
                <p className="mt-2 text-xs text-neutral-400">
                  IP передачи: {dispute.deliveryReceipt.ip} ·{' '}
                  {formatDate(new Date(dispute.deliveryReceipt.timestamp))}
                </p>
              </>
            ) : (
              <p className="text-xs text-neutral-400">Delivery receipt отсутствует</p>
            )}
          </div>
        </div>

        {/* Resolution panel */}
        <div>
          {isOpen ? (
            <ResolutionPanel disputeId={dispute.id} onResolved={load} />
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-semibold text-neutral-700">Спор завершён</p>
              <p className="mt-1 text-xs text-neutral-400">Решение уже принято по данному спору.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function DisputeDetailPage() {
  const { id } = useParams<{ id: string }>()
  return (
    <AdminRoute>
      <AdminLayout>
        {id ? <DisputeDetailContent id={id} /> : <p>Не найдено</p>}
      </AdminLayout>
    </AdminRoute>
  )
}
