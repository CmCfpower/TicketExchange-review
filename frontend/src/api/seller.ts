import { api } from './client'
import { Listing } from './types'

export interface KycPayload {
  email: string
  lastName: string
  firstName: string
  middleName?: string
  passportSeries: string
  passportNumber: string
  payoutMethod: 'card' | 'sbp'
  payoutCard?: string
  payoutPhone?: string
  consentSeller: boolean
}

export interface Payout {
  id: string
  transactionId: string
  listingTitle: string
  amount85: number
  reserve15: number
  reserveReleaseAt: string
  status: 'pending' | 'paid' | 'reserve_pending' | 'reserve_paid'
  paidAt?: string
}

export const sellerApi = {
  submitKyc: (data: KycPayload) =>
    api.put('/users/kyc/seller', {
      name: [data.lastName, data.firstName, data.middleName].filter(Boolean).join(' '),
      email: data.email,
      passportSeries: data.passportSeries,
      passportNumber: data.passportNumber,
      bankDetails: {
        type: data.payoutMethod,
        cardNumber: data.payoutMethod === 'card' ? data.payoutCard : undefined,
        sbpPhone: data.payoutMethod === 'sbp' ? data.payoutPhone : undefined,
      },
    }).then((r) => r.data),

  getMyListings: () =>
    api.get<Listing[]>('/listings/my').then((r) => r.data.map(normalizeListing)),

  getListing: (id: string) =>
    api.get<Listing>(`/listings/${id}`).then((r) => normalizeListing(r.data)),

  cancelListing: (id: string) =>
    api.delete(`/listings/${id}`).then((r) => r.data),

  createListing: (data: FormData) =>
    api.post<{ id: string; presignedUploadUrl: string }>('/listings', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data),

  confirmUpload: (listingId: string, fileKey: string) =>
    api.post(`/listings/${listingId}/confirm-upload`, { fileKey }).then((r) => r.data),

  deliverTicket: (transactionId: string) =>
    api.post(`/transactions/${transactionId}/deliver-ticket`).then((r) => r.data),

  getPayouts: () =>
    api.get<Payout[]>('/transactions/my/payouts').then((r) => r.data),

  respondToDispute: (disputeId: string, data: { explanation: string }) =>
    api.post(`/disputes/${disputeId}/seller-response`, data).then((r) => r.data),
}

function normalizeListing(listing: any): Listing {
  return {
    ...listing,
    price: listing.price ?? listing.salePrice,
    seller: listing.seller ? {
      ...listing.seller,
      rating: listing.seller.rating ?? listing.seller.ratingAvg ?? 0,
      reviewCount: listing.seller.reviewCount ?? 0,
      verified: listing.seller.verified ?? listing.seller.kycStatus === 'verified',
      dealCount: listing.seller.dealCount ?? listing.seller.dealsCount ?? 0,
    } : listing.seller,
  }
}
