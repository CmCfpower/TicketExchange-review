import { ShieldCheck, MessageCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { RatingStars } from './RatingStars'
import { Button } from './Button'

interface SellerCardProps {
  name: string
  avatarUrl?: string
  rating: number         // 1–5
  reviewCount: number
  verified: boolean
  dealCount: number
  onContact?: () => void
  className?: string
}

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/)
  const letters = parts.length >= 2
    ? parts[0][0] + parts[1][0]
    : name.slice(0, 2)
  return <span className="text-base font-semibold text-primary uppercase">{letters}</span>
}

export function SellerCard({
  name,
  avatarUrl,
  rating,
  reviewCount,
  verified,
  dealCount,
  onContact,
  className,
}: SellerCardProps) {
  return (
    <div className={cn('rounded-xl border border-neutral-200 bg-white p-4', className)}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Продавец</p>

      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
          {avatarUrl
            ? <img src={avatarUrl} alt={name} className="h-full w-full rounded-full object-cover" />
            : <Initials name={name} />}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-neutral-900">{name}</p>
            {verified && (
              <ShieldCheck size={14} className="shrink-0 text-success" aria-label="Верифицирован" />
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <RatingStars value={rating} size={12} />
            <span className="text-xs text-neutral-500">{rating.toFixed(1)} ({reviewCount})</span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-400">{dealCount} сделок</p>
        </div>
      </div>

      {onContact && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3 w-full"
          onClick={onContact}
        >
          <MessageCircle size={14} />
          Написать продавцу
        </Button>
      )}
    </div>
  )
}
