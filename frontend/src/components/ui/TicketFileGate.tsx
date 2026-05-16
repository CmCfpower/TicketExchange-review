import { Lock, FileText, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'
import { TransactionStatus } from './StatusBadge'

interface TicketFileGateProps {
  status: TransactionStatus
  onOpen?: () => void
  loading?: boolean
  className?: string
}

const UNLOCKED: TransactionStatus[] = ['delivered', 'confirmed', 'completed']

export function TicketFileGate({ status, onOpen, loading, className }: TicketFileGateProps) {
  const unlocked = UNLOCKED.includes(status)

  return (
    <div className={cn(
      'flex flex-col items-center gap-4 rounded-xl border-2 border-dashed p-8 text-center',
      unlocked ? 'border-success/40 bg-success-light' : 'border-neutral-200 bg-neutral-50',
      className,
    )}>
      {unlocked ? (
        <>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/10">
            <FileText size={28} className="text-success" />
          </div>
          <div>
            <p className="text-base font-semibold text-neutral-900">Билет доступен</p>
            <p className="text-sm text-neutral-500">Нажмите, чтобы открыть файл</p>
          </div>
          <Button onClick={onOpen} loading={loading} variant="primary" size="md">
            <ExternalLink size={16} />
            Открыть билет
          </Button>
        </>
      ) : (
        <>
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
            <Lock size={28} className="text-neutral-400" />
          </div>
          <div>
            <p className="text-base font-semibold text-neutral-700">Файл будет доступен после оплаты</p>
            <p className="text-sm text-neutral-500">
              {status === 'escrow'
                ? 'Продавец передаёт билет — ожидайте'
                : 'Завершите оплату для получения доступа'}
            </p>
          </div>
        </>
      )}
    </div>
  )
}
