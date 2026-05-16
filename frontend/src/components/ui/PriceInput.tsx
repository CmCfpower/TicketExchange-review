import { forwardRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { MAX_PRICE_MULTIPLIER, COMMISSION_RATE } from '@/lib/utils'

interface PriceInputProps {
  label?: string
  nominalPrice: number        // в рублях
  value: number
  onChange: (value: number) => void
  error?: string
  className?: string
}

export const PriceInput = forwardRef<HTMLInputElement, PriceInputProps>(
  ({ label = 'Ваша цена', nominalPrice, value, onChange, error, className }, ref) => {
    const maxPrice = Math.floor(nominalPrice * MAX_PRICE_MULTIPLIER)
    const buyerPays = value ? Math.round(value * (1 + COMMISSION_RATE)) : 0
    const isAtMax = value >= maxPrice
    const isOverMax = value > maxPrice

    const [raw, setRaw] = useState(value ? String(value) : '')

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const str = e.target.value.replace(/\D/g, '')
      setRaw(str)
      const num = parseInt(str, 10) || 0
      onChange(Math.min(num, maxPrice))
    }

    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-neutral-700">
          {label} <span className="text-danger">*</span>
        </label>

        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">₽</span>
          <input
            ref={ref}
            type="text"
            inputMode="numeric"
            value={raw}
            onChange={handleChange}
            placeholder="0"
            className={cn(
              'h-10 w-full rounded-lg border bg-white pl-7 pr-3 text-sm text-neutral-900',
              'focus:outline-none focus:ring-2',
              isOverMax || error
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : isAtMax
                ? 'border-warning focus:border-warning focus:ring-warning/20'
                : 'border-neutral-300 focus:border-primary focus:ring-primary/20',
              className,
            )}
          />
        </div>

        {/* Прогресс-бар заполнения */}
        {nominalPrice > 0 && (
          <div className="h-1.5 w-full rounded-full bg-neutral-200">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-200',
                isAtMax ? 'bg-warning' : 'bg-primary',
              )}
              style={{ width: `${Math.min((value / maxPrice) * 100, 100)}%` }}
            />
          </div>
        )}

        {/* Лимит и расчёт для покупателя */}
        <div className="flex items-center justify-between text-xs">
          <span className={cn('text-neutral-500', isAtMax && 'text-warning font-medium')}>
            Макс: ₽{maxPrice.toLocaleString('ru-RU')}
          </span>
          {buyerPays > 0 && (
            <span className="text-neutral-600">
              Покупатель заплатит:{' '}
              <strong className="text-neutral-900">₽{buyerPays.toLocaleString('ru-RU')}</strong>
            </span>
          )}
        </div>

        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    )
  },
)
PriceInput.displayName = 'PriceInput'
