import { cn } from '@/lib/utils'

export type DisputeReason = 'not_scanned' | 'wrong_event' | 'not_delivered'

interface Option {
  value: DisputeReason
  label: string
  description: string
}

const OPTIONS: Option[] = [
  {
    value: 'not_scanned',
    label: 'Билет не прошёл на входе',
    description: 'Сканер на входе в мероприятие отклонил билет',
  },
  {
    value: 'wrong_event',
    label: 'Данные мероприятия не совпадают',
    description: 'Другая дата, место или название мероприятия',
  },
  {
    value: 'not_delivered',
    label: 'Билет не был передан',
    description: 'Продавец не передал файл в течение 24 часов',
  },
]

interface DisputeReasonSelectProps {
  value: DisputeReason | null
  onChange: (value: DisputeReason) => void
  error?: string
}

export function DisputeReasonSelect({ value, onChange, error }: DisputeReasonSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-neutral-700">
        Причина претензии <span className="text-danger">*</span>
      </label>

      <div className="flex flex-col gap-2">
        {OPTIONS.map((opt) => {
          const selected = value === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150',
                selected
                  ? 'border-danger bg-danger-light'
                  : 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50',
              )}
            >
              <div className={cn(
                'mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 transition-colors',
                selected ? 'border-danger bg-danger' : 'border-neutral-300',
              )}>
                {selected && <div className="m-0.5 h-2 w-2 rounded-full bg-white" />}
              </div>
              <div>
                <p className={cn('text-sm font-medium', selected ? 'text-danger' : 'text-neutral-800')}>
                  {opt.label}
                </p>
                <p className="text-xs text-neutral-500">{opt.description}</p>
              </div>
            </button>
          )
        })}
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      <p className="text-xs text-neutral-400">
        Другие причины (например, «передумал») не являются основанием для претензии.
      </p>
    </div>
  )
}
