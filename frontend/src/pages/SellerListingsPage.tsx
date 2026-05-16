import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Plus, PackageCheck, AlertTriangle } from 'lucide-react'
import { sellerApi } from '@/api/seller'
import { Listing } from '@/api/types'
import { Button, StatusBadge, CountdownTimer, useToast } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { DeliverTicketModal } from '@/components/seller/DeliverTicketModal'
import { DisputeResponseModal } from '@/components/seller/DisputeResponseModal'
import { formatPrice, formatDate } from '@/lib/utils'

interface DeliverTarget { transactionId: string; listingTitle: string }
interface DisputeTarget { disputeId: string }

function SellerListingsContent() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [deliverTarget, setDeliverTarget] = useState<DeliverTarget | null>(null)
  const [disputeTarget, setDisputeTarget] = useState<DisputeTarget | null>(null)

  const fetch = () => {
    setLoading(true)
    sellerApi.getMyListings()
      .then(setListings)
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetch() }, [])

  const handleCancel = async (id: string) => {
    setCancellingId(id)
    try {
      await sellerApi.cancelListing(id)
      toast({ type: 'success', message: 'Объявление снято' })
      fetch()
    } catch {
      toast({ type: 'error', message: 'Не удалось снять объявление' })
    } finally {
      setCancellingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const active = listings.filter((l) => !['completed', 'cancelled'].includes(l.status))
  const history = listings.filter((l) => ['completed', 'cancelled'].includes(l.status))

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-neutral-900">Мои объявления</h1>
        <Link to="/listings/new">
          <Button variant="primary" size="sm">
            <Plus size={16} />
            Создать
          </Button>
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <p className="text-lg font-semibold text-neutral-700">Объявлений пока нет</p>
          <Link to="/listings/new">
            <Button variant="primary" size="md">
              <Plus size={16} />
              Создать первое
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {active.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Активные</h2>
              <div className="flex flex-col gap-3">
                {active.map((listing) => (
                  <SellerListingCard
                    key={listing.id}
                    listing={listing}
                    cancellingId={cancellingId}
                    onCancel={handleCancel}
                    onDeliver={(transactionId) =>
                      setDeliverTarget({ transactionId, listingTitle: listing.title })
                    }
                    onDispute={(disputeId) => setDisputeTarget({ disputeId })}
                    onClick={() => navigate(`/account/listings/${listing.id}`)}
                  />
                ))}
              </div>
            </section>
          )}

          {history.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">История</h2>
              <div className="flex flex-col gap-3">
                {history.map((listing) => (
                  <SellerListingCard
                    key={listing.id}
                    listing={listing}
                    cancellingId={cancellingId}
                    onCancel={handleCancel}
                    onDeliver={() => {}}
                    onDispute={() => {}}
                    onClick={() => navigate(`/account/listings/${listing.id}`)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {deliverTarget && (
        <DeliverTicketModal
          open
          transactionId={deliverTarget.transactionId}
          listingTitle={deliverTarget.listingTitle}
          onClose={() => setDeliverTarget(null)}
          onSuccess={() => { setDeliverTarget(null); fetch() }}
        />
      )}

      {disputeTarget && (
        <DisputeResponseModal
          open
          disputeId={disputeTarget.disputeId}
          onClose={() => setDisputeTarget(null)}
          onSuccess={() => { setDisputeTarget(null); fetch() }}
        />
      )}
    </>
  )
}

interface CardProps {
  listing: Listing
  cancellingId: string | null
  onCancel: (id: string) => void
  onDeliver: (transactionId: string) => void
  onDispute: (disputeId: string) => void
  onClick: () => void
}

function SellerListingCard({ listing, cancellingId, onCancel, onDeliver, onDispute, onClick }: CardProps) {
  const isSold = listing.status === 'sold'
  const isDisputed = listing.status === 'disputed'

  return (
    <div
      className="cursor-pointer rounded-xl border border-neutral-200 bg-white p-4 hover:border-primary/30 hover:shadow-sm transition-shadow"
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="font-semibold text-neutral-900 truncate">{listing.title}</p>
          <p className="text-xs text-neutral-500 mt-0.5">
            {formatDate(new Date(listing.eventDate))} · {listing.venue}
          </p>
        </div>
        <StatusBadge status={listing.status} />
      </div>

      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-neutral-500">Цена продажи</span>
        <span className="font-semibold text-neutral-900">{formatPrice(listing.price)}</span>
      </div>

      {/* Reserved countdown */}
      {listing.status === 'reserved' && (
        <div className="mb-3 flex items-center gap-2 text-sm text-neutral-600">
          <span>Резервируется</span>
          <CountdownTimer deadline={new Date(Date.now() + 15 * 60_000).toISOString()} />
        </div>
      )}

      {/* Actions — stop propagation so row click doesn't fire */}
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        {isSold && (
          <Button
            variant="danger"
            size="sm"
            className="flex-1"
            onClick={() => onDeliver(listing.id)}
          >
            <PackageCheck size={14} />
            Передать билет
          </Button>
        )}

        {isDisputed && (
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            onClick={() => onDispute(listing.id)}
          >
            <AlertTriangle size={14} />
            Ответить на претензию
          </Button>
        )}

        {listing.status === 'active' && (
          <Button
            variant="ghost"
            size="sm"
            loading={cancellingId === listing.id}
            onClick={() => onCancel(listing.id)}
          >
            Снять
          </Button>
        )}
      </div>
    </div>
  )
}

export default function SellerListingsPage() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <div className="mx-auto max-w-2xl">
          <SellerListingsContent />
        </div>
      </PageLayout>
    </ProtectedRoute>
  )
}
