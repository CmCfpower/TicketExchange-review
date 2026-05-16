import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { transactionsApi } from '@/api/transactions'
import { Transaction } from '@/api/types'
import { disputeSchema, DisputeFormData } from '@/schemas/dispute'
import { reachGoal } from '@/lib/analytics'
import {
  Button, DisputeReasonSelect, FileUpload, FormField, EscrowTimeline, StatusBadge, useToast,
} from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'

function DisputeContent({ id }: { id: string }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [tx, setTx] = useState<Transaction | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const { handleSubmit, setValue, watch, formState: { errors } } = useForm<DisputeFormData>({
    resolver: zodResolver(disputeSchema),
  })

  const reason = watch('reason')

  useEffect(() => {
    transactionsApi.getById(id)
      .then(setTx)
      .finally(() => setLoading(false))
  }, [id])

  const onSubmit = async (data: DisputeFormData) => {
    if (!evidenceFile) {
      toast({ type: 'error', message: 'Прикрепите доказательство' })
      return
    }
    setSubmitting(true)
    try {
      await transactionsApi.openDispute(id, { reason: data.reason, description: data.description ?? '', file: evidenceFile })
      reachGoal('dispute_opened')
      setSubmitted(true)
      toast({ type: 'success', message: 'Претензия отправлена' })
    } catch (e: any) {
      toast({ type: 'error', message: e?.response?.data?.message ?? 'Ошибка отправки претензии' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!tx) return <p className="text-sm text-neutral-500">Сделка не найдена.</p>

  const canDispute = ['confirmed', 'completed'].includes(tx.status) &&
    tx.claimsWindowEnd && new Date(tx.claimsWindowEnd) > new Date()

  if (tx.status === 'disputed' || submitted) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-4 text-2xl font-bold text-neutral-900">Претензия</h1>
        <div className="mb-4 flex items-center gap-3">
          <p className="text-sm text-neutral-700">{tx.listing.title}</p>
          <StatusBadge status={tx.status} />
        </div>
        <EscrowTimeline status="disputed" />
        <p className="mt-4 text-sm text-neutral-500">
          Арбитраж рассмотрит вашу претензию в течение 3 рабочих дней и свяжется с вами.
        </p>
        <Button variant="secondary" size="md" className="mt-4" onClick={() => navigate('/account/purchases')}>
          К покупкам
        </Button>
      </div>
    )
  }

  if (!canDispute) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-4 text-2xl font-bold text-neutral-900">Претензия недоступна</h1>
        <p className="text-sm text-neutral-500">
          Окно для подачи претензии закрыто или транзакция находится в статусе, не допускающем претензию.
        </p>
        <Button variant="secondary" size="md" className="mt-4" onClick={() => navigate('/account/purchases')}>
          К покупкам
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold text-neutral-900">Подать претензию</h1>
      <p className="mb-6 text-sm text-neutral-500">{tx.listing.title}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <DisputeReasonSelect
          value={reason ?? null}
          onChange={(v) => setValue('reason', v, { shouldValidate: true })}
          error={errors.reason?.message}
        />

        <FileUpload
          file={evidenceFile}
          onFileSelect={setEvidenceFile}
          onFileRemove={() => setEvidenceFile(null)}
        />

        <FormField
          label="Описание (необязательно)"
          hint="Расскажите подробнее о ситуации"
        >
          <textarea
            rows={4}
            placeholder="Дополнительные детали..."
            onChange={(e) => setValue('description', e.target.value)}
            className="w-full rounded-xl border border-neutral-200 p-3 text-sm resize-none focus:border-primary focus:outline-none"
          />
        </FormField>

        <Button type="submit" variant="danger" size="md" loading={submitting} className="w-full">
          Отправить претензию
        </Button>

        <p className="text-center text-xs text-neutral-400">
          После отправки сделка перейдёт в статус «Претензия» и средства будут удержаны до решения арбитража.
        </p>
      </form>
    </div>
  )
}

export default function DisputePage() {
  const { id } = useParams<{ id: string }>()
  return (
    <ProtectedRoute>
      <PageLayout>
        {id ? <DisputeContent id={id} /> : <p className="text-sm text-neutral-500">Неверный адрес</p>}
      </PageLayout>
    </ProtectedRoute>
  )
}
