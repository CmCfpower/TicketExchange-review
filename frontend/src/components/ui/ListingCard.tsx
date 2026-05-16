import { Calendar, MapPin, Tag } from 'lucide-react'
import { cn, formatPrice, formatDate } from '@/lib/utils'
import { ListingStatus, StatusBadge } from './StatusBadge'
import { RatingStars } from './RatingStars'

interface ListingCardProps {
  id: string
  title: string
  eventDate: Date | string
  venue: string
  price: number
  nominalPrice: number
  sellerName: string
  sellerRating: number
  sellerVerified: boolean
  status: ListingStatus
  imageUrl?: string
  onClick?: () => void
  className?: string
}

export function ListingCard({
  title,
  eventDate,
  venue,
  price,
  nominalPrice,
  sellerName,
  sellerRating,
  sellerVerified,
  status,
  imageUrl,
  onClick,
  className,
}: ListingCardProps) {
  const markup = Math.round(((price - nominalPrice) / nominalPrice) * 100)
  const isActive = status === 'active'

  return (
    <div
      onClick={isActive ? onClick : undefined}
      className={cn(
        'rounded-xl border border-neutral-200 bg-white overflow-hidden transition-shadow duration-150',
        isActive && onClick && 'cursor-pointer hover:shadow-md hover:border-primary/30',
        !isActive && 'opacity-70',
        className,
      )}
    >
      {/* Image or placeholder */}
      <div className="relative h-36 bg-neutral-100">
        {imageUrl
          ? <img src={imageUrl} alt={title} className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center">
              <Tag size={32} className="text-neutral-300" />
            </div>
        }
        <div className="absolute right-2 top-2">
          <StatusBadge status={status} />
        </div>
      </div>

      {/* Body */}
      <div className="p-3">
        <p className="line-clamp-2 text-sm font-semibold text-neutral-900 leading-snug">{title}</p>

        <div className="mt-2 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Calendar size={12} className="shrink-0" />
            {formatDate(new Date(eventDate))}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <MapPin size={12} className="shrink-0" />
            <span className="truncate">{venue}</span>
          </div>
        </div>

        {/* Price row */}
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-base font-bold text-neutral-900">{formatPrice(price)}</p>
            {markup > 0 && (
              <p className="text-xs text-neutral-400">
                номинал {formatPrice(nominalPrice)} (+{markup}%)
              </p>
            )}
          </div>
        </div>

        {/* Seller */}
        <div className="mt-2 flex items-center gap-1.5 border-t border-neutral-100 pt-2">
          <RatingStars value={sellerRating} size={11} />
          <span className="text-xs text-neutral-500 truncate">{sellerName}</span>
          {sellerVerified && (
            <span className="shrink-0 rounded-full bg-success/10 px-1.5 py-px text-[10px] font-medium text-success">
              ✓
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
