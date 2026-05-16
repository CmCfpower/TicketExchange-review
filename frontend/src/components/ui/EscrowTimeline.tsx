import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TransactionStatus } from './StatusBadge'

interface Step {
  key: TransactionStatus
  label: string
  description: string
}

const STEPS: Step[] = [
  { key: 'escrow',    label: 'Оплата',        description: 'Деньги заморожены у гаранта' },
  { key: 'delivered', label: 'Передача',       description: 'Продавец передаёт билет' },
  { key: 'confirmed', label: 'Подтверждение',  description: 'Покупатель получил билет' },
  { key: 'completed', label: 'Мероприятие',    description: '7 дней на претензию' },
]

const STATUS_STEP_INDEX: Partial<Record<TransactionStatus, number>> = {
  pending:   -1,
  escrow:     0,
  delivered:  1,
  confirmed:  2,
  completed:  3,
  disputed:   2,
  refunded:   3,
}

interface EscrowTimelineProps {
  status: TransactionStatus
  compact?: boolean
}

export function EscrowTimeline({ status, compact = false }: EscrowTimelineProps) {
  const currentIdx = STATUS_STEP_INDEX[status] ?? -1

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        {STEPS.map((step, i) => (
          <div key={step.key} className="flex items-center gap-1">
            <div className={cn(
              'h-2 w-2 rounded-full',
              i < currentIdx  ? 'bg-success'
              : i === currentIdx ? 'bg-primary'
              : 'bg-neutral-200',
            )} />
            {i < STEPS.length - 1 && (
              <div className={cn('h-px w-4', i < currentIdx ? 'bg-success' : 'bg-neutral-200')} />
            )}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="rounded-xl bg-neutral-50 p-4">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Как работает гарантия
      </p>
      <div className="flex flex-col gap-0">
        {STEPS.map((step, i) => {
          const done    = i < currentIdx
          const active  = i === currentIdx
          const isLast  = i === STEPS.length - 1

          return (
            <div key={step.key} className="flex gap-3">
              {/* Dot + line */}
              <div className="flex flex-col items-center">
                <div className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  done   ? 'bg-success text-white'
                  : active ? 'bg-primary text-white ring-4 ring-primary/20'
                  :          'bg-neutral-200 text-neutral-500',
                )}>
                  {done ? <Check size={12} /> : i + 1}
                </div>
                {!isLast && (
                  <div className={cn('mt-1 w-px flex-1', done ? 'bg-success' : 'bg-neutral-200')}
                    style={{ minHeight: 20 }} />
                )}
              </div>

              {/* Text */}
              <div className={cn('pb-4', isLast && 'pb-0')}>
                <p className={cn('text-sm font-medium', active ? 'text-primary' : done ? 'text-neutral-700' : 'text-neutral-400')}>
                  {step.label}
                </p>
                <p className="text-xs text-neutral-500">{step.description}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
