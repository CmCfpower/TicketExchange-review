import { cn } from '@/lib/utils'

// Статусы объявлений
export type ListingStatus = 'draft' | 'active' | 'reserved' | 'sold' | 'completed' | 'cancelled' | 'disputed'

// Статусы транзакций
export type TransactionStatus =
  | 'pending' | 'escrow' | 'delivered' | 'confirmed'
  | 'completed' | 'disputed' | 'refunded' | 'cancelled'

type Status = ListingStatus | TransactionStatus

const labels: Record<Status, string> = {
  // Объявления
  draft:       'Черновик',
  active:      'Активно',
  reserved:    'Покупается',
  sold:        'Нужно передать',
  completed:   'Завершено',
  cancelled:   'Снято',
  // Транзакции
  pending:     'Ожидает оплаты',
  escrow:      'Оплачено',
  delivered:   'Передан',
  confirmed:   'Получен',
  disputed:    'Претензия',
  refunded:    'Возврат',
}

const styles: Record<Status, string> = {
  draft:       'bg-neutral-100 text-neutral-600',
  active:      'bg-success-light text-success',
  reserved:    'bg-warning-light text-warning',
  sold:        'bg-danger-light text-danger font-semibold',
  completed:   'bg-neutral-100 text-neutral-500',
  cancelled:   'bg-neutral-100 text-neutral-400 line-through',
  pending:     'bg-warning-light text-warning',
  escrow:      'bg-primary-light text-primary',
  delivered:   'bg-primary-light text-primary',
  confirmed:   'bg-success-light text-success',
  disputed:    'bg-danger-light text-danger',
  refunded:    'bg-neutral-100 text-neutral-600',
}

interface StatusBadgeProps {
  status: Status
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs', styles[status], className)}>
      {labels[status]}
    </span>
  )
}
