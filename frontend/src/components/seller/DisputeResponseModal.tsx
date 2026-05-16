import { useState } from 'react'
import { sellerApi } from '@/api/seller'
import { Modal, Button, FormField, FileUpload, useToast } from '@/components/ui'

interface DisputeResponseModalProps {
  disputeId: string
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function DisputeResponseModal({ disputeId, open, onClose, onSuccess }: DisputeResponseModalProps) {
  const { toast } = useToast()
  const [explanation, setExplanation] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (explanation.trim().length < 10) {
      toast({ type: 'error', message: 'Напишите объяснение (минимум 10 символов)' })
      return
    }
    setSubmitting(true)
    try {
      await sellerApi.respondToDispute(disputeId, { explanation })
      toast({ type: 'success', message: 'Ответ отправлен' })
      onSuccess()
    } catch {
      toast({ type: 'error', message: 'Не удалось отправить ответ. Попробуйте позже.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ответ на претензию">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-neutral-500">
          Опишите вашу позицию. Администратор рассмотрит ответ в течение 5 рабочих дней.
        </p>

        <FormField label="Объяснение" required>
          <textarea
            rows={5}
            placeholder="Изложите ситуацию со своей стороны..."
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            className="w-full resize-none rounded-xl border border-neutral-200 p-3 text-sm focus:border-primary focus:outline-none"
          />
        </FormField>

        <FileUpload
          file={file}
          onFileSelect={setFile}
          onFileRemove={() => setFile(null)}
          error=""
        />
        <p className="text-xs text-neutral-400">Доказательства — необязательно</p>

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            size="md"
            className="flex-1"
            loading={submitting}
            onClick={handleSubmit}
          >
            Отправить ответ
          </Button>
        </div>
      </div>
    </Modal>
  )
}
