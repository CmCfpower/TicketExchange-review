import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { SlidersHorizontal, X } from 'lucide-react'
import { listingsApi } from '@/api/listings'
import { Listing, ListingsFilter } from '@/api/types'
import { ListingCard, Button } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'

const CATEGORIES = [
  { value: '', label: 'Все' },
  { value: 'concert', label: 'Концерты' },
  { value: 'sport', label: 'Спорт' },
  { value: 'theater', label: 'Театр' },
  { value: 'standup', label: 'Стендап' },
  { value: 'other', label: 'Другое' },
]

function ListingSkeleton() {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden animate-pulse">
      <div className="h-36 bg-neutral-200" />
      <div className="p-3 flex flex-col gap-2">
        <div className="h-4 w-3/4 rounded bg-neutral-200" />
        <div className="h-3 w-1/2 rounded bg-neutral-200" />
        <div className="h-3 w-2/3 rounded bg-neutral-200" />
        <div className="mt-2 h-5 w-1/3 rounded bg-neutral-200" />
      </div>
    </div>
  )
}

export default function CatalogPage() {
  const navigate = useNavigate()
  const [listings, setListings] = useState<Listing[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  const [filters, setFilters] = useState<ListingsFilter>({
    category: '',
    priceMin: undefined,
    priceMax: undefined,
  })

  const LIMIT = 12

  const fetchListings = useCallback(async (f: ListingsFilter, p: number, append = false) => {
    if (!append) setLoading(true)
    else setLoadingMore(true)
    try {
      const res = await listingsApi.getAll({ ...f, page: p, limit: LIMIT })
      setListings((prev) => append ? [...prev, ...res.data] : res.data)
      setTotal(res.total)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    setPage(1)
    fetchListings(filters, 1)
  }, [filters, fetchListings])

  const loadMore = () => {
    const next = page + 1
    setPage(next)
    fetchListings(filters, next, true)
  }

  const hasMore = listings.length < total

  return (
    <PageLayout>
      {/* Header row */}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Билеты</h1>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowFilters((v) => !v)}
          className="sm:hidden"
        >
          <SlidersHorizontal size={14} />
          Фильтры
        </Button>
      </div>

      <div className="flex gap-6">
        {/* Sidebar filters — desktop sticky */}
        <aside className={`
          w-60 shrink-0 flex-col gap-4
          hidden sm:flex
        `}>
          <FiltersPanel
            filters={filters}
            onChange={(f) => setFilters(f)}
          />
        </aside>

        {/* Mobile drawer */}
        {showFilters && (
          <div className="fixed inset-0 z-50 flex sm:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilters(false)} />
            <div className="relative ml-auto h-full w-72 bg-white p-4 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <p className="font-semibold text-neutral-900">Фильтры</p>
                <button onClick={() => setShowFilters(false)}>
                  <X size={18} className="text-neutral-500" />
                </button>
              </div>
              <FiltersPanel
                filters={filters}
                onChange={(f) => { setFilters(f); setShowFilters(false) }}
              />
            </div>
          </div>
        )}

        {/* Grid */}
        <div className="flex-1">
          {/* Category pills */}
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setFilters((f) => ({ ...f, category: cat.value }))}
                className={`
                  shrink-0 rounded-full px-3 py-1 text-sm font-medium transition-colors
                  ${filters.category === cat.value
                    ? 'bg-primary text-white'
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:border-primary hover:text-primary'}
                `}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <ListingSkeleton key={i} />)}
            </div>
          ) : listings.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <p className="text-lg font-semibold text-neutral-700">Объявлений пока нет</p>
              <p className="text-sm text-neutral-500">Попробуйте изменить фильтры</p>
              <Button variant="secondary" size="sm" onClick={() => setFilters({ category: '' })}>
                Сбросить фильтры
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                {listings.map((l) => (
                  <ListingCard
                    key={l.id}
                    id={l.id}
                    title={l.title}
                    eventDate={l.eventDate}
                    venue={l.venue}
                    price={l.price}
                    nominalPrice={l.nominalPrice}
                    status={l.status}
                    imageUrl={l.imageUrl}
                    sellerName={l.seller.name}
                    sellerRating={l.seller.rating}
                    sellerVerified={l.seller.verified}
                    onClick={() => navigate(`/listings/${l.id}`)}
                  />
                ))}
              </div>
              {hasMore && (
                <div className="mt-6 flex justify-center">
                  <Button
                    variant="secondary"
                    size="md"
                    loading={loadingMore}
                    onClick={loadMore}
                  >
                    Загрузить ещё
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageLayout>
  )
}

function FiltersPanel({
  filters,
  onChange,
}: {
  filters: ListingsFilter
  onChange: (f: ListingsFilter) => void
}) {
  const [local, setLocal] = useState(filters)

  const apply = () => onChange(local)
  const reset = () => { const f = { category: '' }; setLocal(f); onChange(f) }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-sm font-semibold text-neutral-700">Фильтры</p>

      {/* Price range */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-neutral-500">Цена, ₽</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            placeholder="от"
            value={local.priceMin ?? ''}
            onChange={(e) => setLocal((f) => ({ ...f, priceMin: e.target.value ? +e.target.value : undefined }))}
            className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:border-primary focus:outline-none"
          />
          <span className="text-neutral-400">—</span>
          <input
            type="number"
            min={0}
            placeholder="до"
            value={local.priceMax ?? ''}
            onChange={(e) => setLocal((f) => ({ ...f, priceMax: e.target.value ? +e.target.value : undefined }))}
            className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Date */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-neutral-500">Дата события</label>
        <input
          type="date"
          value={local.dateFrom ?? ''}
          onChange={(e) => setLocal((f) => ({ ...f, dateFrom: e.target.value || undefined }))}
          className="w-full rounded-lg border border-neutral-200 px-2 py-1.5 text-sm focus:border-primary focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button variant="primary" size="sm" className="w-full" onClick={apply}>Применить</Button>
        <Button variant="ghost" size="sm" className="w-full" onClick={reset}>Сбросить</Button>
      </div>
    </div>
  )
}
