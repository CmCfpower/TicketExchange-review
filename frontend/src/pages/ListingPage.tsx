import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Calendar, MapPin, Armchair, AlertCircle } from 'lucide-react'
import { listingsApi } from '@/api/listings'
import { transactionsApi } from '@/api/transactions'
import { Listing } from '@/api/types'
import { useAuth } from '@/context/AuthContext'
import {
  Button, SellerCard, EscrowTimeline, StatusBadge, useToast,
} from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { formatPrice, formatDate, COMMISSION_RATE } from '@/lib/utils'
import { reachGoal } from '@/lib/analytics'

export default function ListingPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [listing, setListing] = useState<Listing | null>(null)
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    listingsApi.getById(id)
      .then((l) => { setListing(l); reachGoal('listing_view') })
      .catch(() => setError('Объявление не найдено'))
      .finally(() => setLoading(false))
  }, [id])

  const handleBuy = async () => {
    if (!user) {
      navigate(`/login?return_url=${encodeURIComponent(window.location.pathname)}`)
      return
    }
    if (!listing) return
    reachGoal('buy_clicked')
    setBuying(true)
    try {
      const { paymentUrl } = await transactionsApi.create(listing.id)
      window.location.href = paymentUrl
    } catch (e: any) {
      toast({ type: 'error', message: e?.response?.data?.message ?? 'Ошибка создания сделки' })
    } finally {
      setBuying(false)
    }
  }

  if (loading) {
    return (
      <PageLayout>
        <div className="flex h-60 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </PageLayout>
    )
  }

  if (error || !listing) {
    return (
      <PageLayout>
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <AlertCircle size={40} className="text-neutral-300" />
          <p className="text-lg font-semibold text-neutral-700">{error || 'Объявление не найдено'}</p>
          <Button variant="secondary" size="md" onClick={() => navigate('/')}>
            Вернуться в каталог
          </Button>
        </div>
      </PageLayout>
    )
  }

  const commission = Math.round(listing.price * COMMISSION_RATE)
  const total = listing.price + commission
  const isActive = listing.status === 'active'

  return (
    <PageLayout>
      <div className="mx-auto max-w-4xl">
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="mb-4 text-sm text-neutral-500 hover:text-neutral-900"
        >
          ← Назад
        </button>

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main content */}
          <div className="flex flex-col gap-4">
            {/* Image or placeholder */}
            {listing.imageUrl ? (
              <img
                src={listing.imageUrl}
                alt={listing.title}
                className="h-56 w-full rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-56 items-center justify-center rounded-xl bg-neutral-100">
                <p className="text-sm text-neutral-400">Фото не добавлено</p>
              </div>
            )}

            {/* Title + status */}
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold text-neutral-900 leading-tight">{listing.title}</h1>
              <StatusBadge status={listing.status} />
            </div>

            {/* Event details */}
            <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center gap-2 text-sm text-neutral-700">
                <Calendar size={16} className="text-neutral-400 shrink-0" />
                {formatDate(new Date(listing.eventDate))}
              </div>
              <div className="flex items-center gap-2 text-sm text-neutral-700">
                <MapPin size={16} className="text-neutral-400 shrink-0" />
                {listing.venue}
              </div>
              {(listing.section || listing.row || listing.seat) && (
                <div className="flex items-center gap-2 text-sm text-neutral-700">
                  <Armchair size={16} className="text-neutral-400 shrink-0" />
                  {[listing.section && `Сектор ${listing.section}`, listing.row && `Ряд ${listing.row}`, listing.seat && `Место ${listing.seat}`]
                    .filter(Boolean).join(' · ')}
                </div>
              )}
            </div>

            {listing.description && (
              <p className="text-sm text-neutral-600 leading-relaxed">{listing.description}</p>
            )}

            {/* Escrow info */}
            <EscrowTimeline status="escrow" />
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-4">
            {/* Price block */}
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Стоимость
              </p>

              {/* Transparent price breakdown */}
              <div className="mb-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">Цена продавца</span>
                  <span className="font-medium text-neutral-900">{formatPrice(listing.price)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">Комиссия сервиса 9%</span>
                  <span className="font-medium text-neutral-900">{formatPrice(commission)}</span>
                </div>
                <div className="mt-1 border-t border-neutral-100 pt-2 flex items-center justify-between">
                  <span className="font-semibold text-neutral-900">Итого</span>
                  <span className="text-lg font-bold text-neutral-900">{formatPrice(total)}</span>
                </div>
              </div>

              {listing.nominalPrice > 0 && (
                <p className="mb-4 text-xs text-neutral-400">
                  Номинал: {formatPrice(listing.nominalPrice)}
                </p>
              )}

              <Button
                variant="primary"
                size="md"
                className="w-full"
                loading={buying}
                disabled={!isActive}
                onClick={handleBuy}
              >
                {isActive ? 'Купить безопасно' : 'Недоступно'}
              </Button>

              {!isActive && (
                <p className="mt-2 text-center text-xs text-neutral-400">
                  Это объявление уже не активно
                </p>
              )}
            </div>

            {/* Seller */}
            <SellerCard
              name={listing.seller.name}
              avatarUrl={listing.seller.avatarUrl}
              rating={listing.seller.rating}
              reviewCount={listing.seller.reviewCount}
              verified={listing.seller.verified}
              dealCount={listing.seller.dealCount}
            />
          </div>
        </div>
      </div>
    </PageLayout>
  )
}
