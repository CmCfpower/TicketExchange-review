import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { XCircle } from 'lucide-react'
import { Button } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'

export default function CheckoutFailPage() {
  const [params] = useSearchParams()
  const listingId = params.get('listingId')
  const navigate = useNavigate()

  return (
    <PageLayout>
      <div className="mx-auto max-w-md py-12 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-danger/10">
          <XCircle size={36} className="text-danger" />
        </div>
        <h1 className="mb-2 text-2xl font-bold text-neutral-900">Оплата не прошла</h1>
        <p className="mb-6 text-sm text-neutral-500">
          Платёж был отклонён. Деньги не списаны. Попробуйте ещё раз или используйте другой способ оплаты.
        </p>
        <div className="flex flex-col gap-3">
          {listingId && (
            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => navigate(`/listings/${listingId}`)}
            >
              Попробовать снова
            </Button>
          )}
          <Link to="/">
            <Button variant="secondary" size="md" className="w-full">
              Вернуться в каталог
            </Button>
          </Link>
        </div>
      </div>
    </PageLayout>
  )
}
