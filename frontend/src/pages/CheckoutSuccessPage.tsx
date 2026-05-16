import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CheckCircle, Loader } from 'lucide-react'
import { transactionsApi } from '@/api/transactions'
import { Transaction } from '@/api/types'
import { Button, StatusBadge } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { reachGoal } from '@/lib/analytics'

export default function CheckoutSuccessPage() {
  const [params] = useSearchParams()
  const transactionId = params.get('transactionId')
  const [tx, setTx] = useState<Transaction | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!transactionId) { setLoading(false); return }
    transactionsApi.getById(transactionId)
      .then((t) => { setTx(t); reachGoal('payment_success') })
      .finally(() => setLoading(false))
  }, [transactionId])

  return (
    <PageLayout>
      <div className="mx-auto max-w-md py-12 text-center">
        {loading ? (
          <Loader size={32} className="mx-auto animate-spin text-primary" />
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
              <CheckCircle size={36} className="text-success" />
            </div>
            <h1 className="mb-2 text-2xl font-bold text-neutral-900">Оплата прошла!</h1>
            {tx ? (
              <>
                <p className="mb-1 text-neutral-600">
                  <span className="font-medium">{tx.listing.title}</span>
                </p>
                <div className="mb-6 flex justify-center">
                  <StatusBadge status={tx.status} />
                </div>
                <p className="mb-6 text-sm text-neutral-500">
                  Деньги в безопасности у гаранта. Продавец должен передать билет в течение 24 часов.
                </p>
              </>
            ) : (
              <p className="mb-6 text-sm text-neutral-500">
                Ваша сделка создана. Следите за статусом в личном кабинете.
              </p>
            )}
            <div className="flex flex-col gap-3">
              <Link to="/account/purchases">
                <Button variant="primary" size="md" className="w-full">
                  Перейти к моим покупкам
                </Button>
              </Link>
              <Link to="/">
                <Button variant="ghost" size="md" className="w-full">
                  В каталог
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </PageLayout>
  )
}
