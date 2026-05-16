import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

interface RatingStarsProps {
  value: number        // 1–5
  max?: number
  size?: number
  interactive?: boolean
  onChange?: (value: number) => void
  className?: string
}

export function RatingStars({ value, max = 5, size = 16, interactive = false, onChange, className }: RatingStarsProps) {
  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      {Array.from({ length: max }, (_, i) => {
        const filled = i < value
        return (
          <button
            key={i}
            type="button"
            disabled={!interactive}
            onClick={() => onChange?.(i + 1)}
            className={cn(
              'transition-transform duration-100',
              interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default',
            )}
          >
            <Star
              size={size}
              className={cn(filled ? 'fill-warning text-warning' : 'fill-neutral-200 text-neutral-200')}
            />
          </button>
        )
      })}
    </div>
  )
}
