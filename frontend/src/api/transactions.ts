import { api } from './client'
import { Transaction } from './types'

export const transactionsApi = {
  create: (listingId: string) =>
    api.post<{ transactionId: string; paymentUrl: string }>('/transactions', { listingId }).then((r) => r.data),

  getById: (id: string) =>
    api.get<Transaction>(`/transactions/${id}`).then((r) => normalizeTransaction(r.data)),

  getMyPurchases: () =>
    api.get<Transaction[]>('/transactions/my/purchases').then((r) => r.data.map(normalizeTransaction)),

  confirmDelivery: (id: string) =>
    api.post<Transaction>(`/transactions/${id}/confirm-delivery`).then((r) => normalizeTransaction(r.data)),

  getTicketUrl: (id: string) =>
    api.get<{ downloadUrl: string }>(`/transactions/${id}/ticket`).then((r) => ({ url: r.data.downloadUrl })),

  openDispute: (id: string, body: { reason: string; description: string; file: File }) => {
    const form = new FormData()
    form.append('transactionId', id)
    form.append('reason', body.reason)
    form.append('description', body.description)
    form.append('evidence_file', body.file)
    return api.post<{ id: string }>('/disputes', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => ({ disputeId: r.data.id }))
  },
}

function normalizeTransaction(tx: any): Transaction {
  return {
    ...tx,
    price: tx.price ?? tx.nominalAmount,
    commission: tx.commission ?? tx.platformFee,
    total: tx.total ?? tx.grossAmount,
    ticketAvailable: tx.ticketAvailable ?? ['delivered', 'confirmed', 'completed', 'disputed'].includes(tx.status),
    updatedAt: tx.updatedAt ?? tx.createdAt,
    listing: tx.listing ? {
      ...tx.listing,
      price: tx.listing.price ?? tx.listing.salePrice,
    } : tx.listing,
  }
}
