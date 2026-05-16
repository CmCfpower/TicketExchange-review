import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { transactionsApi } from '@/api/transactions'
import { Transaction } from '@/api/types'
import { TicketFileGate, useToast } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'

function TicketContent({ id }: { id: string }) {
  const { toast } = useToast()
  const [tx, setTx] = useState<Transaction | null>(null)
  const [loading, setLoading] = useState(true)
  const [openingTicket, setOpeningTicket] = useState(false)

  useEffect(() => {
    transactionsApi.getById(id)
      .then(setTx)
      .finally(() => setLoading(false))
  }, [id])

  const handleOpen = async () => {
    setOpeningTicket(true)
    try {
      const { url } = await transactionsApi.getTicketUrl(id)
      window.open(url, '_blank', 'noopener')
    } catch {
      toast({ type: 'error', message: 'Не удалось получить билет. Попробуйте позже.' })
    } finally {
      setOpeningTicket(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!tx) {
    return <p className="text-sm text-neutral-500">Сделка не найдена.</p>
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-bold text-neutral-900">Ваш билет</h1>
      <p className="mb-6 text-sm text-neutral-500">{tx.listing.title}</p>
      <TicketFileGate status={tx.status} onOpen={handleOpen} loading={openingTicket} />
    </div>
  )
}

export default function TicketPage() {
  const { id } = useParams<{ id: string }>()
  return (
    <ProtectedRoute>
      <PageLayout>
        {id ? <TicketContent id={id} /> : <p className="text-sm text-neutral-500">Неверный адрес</p>}
      </PageLayout>
    </ProtectedRoute>
  )
}
