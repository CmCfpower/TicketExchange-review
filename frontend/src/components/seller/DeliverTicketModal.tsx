import { useState } from 'react'
import { PackageCheck } from 'lucide-react'
import { sellerApi } from '@/api/seller'
import { Modal, Button, useToast } from '@/components/ui'

interface DeliverTicketModalProps {
  transactionId: string
  listingTitle: string
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function DeliverTicketModal({
  transactionId,
  listingTitle,
  open,
  onClose,
  onSuccess,
}: DeliverTicketModalProps) {
  const { toast } = useToast()
  const [confirmed, setConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleDeliver = async () => {
    setSubmitting(true)
    try {
      await sellerApi.deliverTicket(transactionId)
      toast({ type: 'success', message: 'Билет передан! Ожидайте подтверждения покупателя.' })
      onSuccess()
    } catch (e: any) {
      toast({ type: 'error', message: e?.response?.data?.message ?? 'Ошибка передачи билета' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Передача билета">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-neutral-600">
          Вы собираетесь передать билет для сделки:
        </p>
        <p className="rounded-lg bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-800">
          {listingTitle}
        </p>

        <div className="rounded-xl border border-warning/30 bg-warning/5 p-4">
          <p className="text-sm text-warning font-medium mb-1">Важно</p>
          <p className="text-xs text-neutral-600">
            После подтверждения передачи файл будет доступен покупателю. Убедитесь, что передаёте правильный файл через платформу.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-primary"
          />
          <span className="text-sm text-neutral-700">
            Я передал файл билета покупателю через платформу и подтверждаю это действие
          </span>
        </label>

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            size="md"
            className="flex-1"
            disabled={!confirmed}
            loading={submitting}
            onClick={handleDeliver}
          >
            <PackageCheck size={16} />
            Подтвердить передачу
          </Button>
        </div>
      </div>
    </Modal>
  )
}
