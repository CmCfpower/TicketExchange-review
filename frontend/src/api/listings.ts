import { api } from './client'
import { Listing, ListingsFilter, PaginatedResponse } from './types'

export const listingsApi = {
  getAll: (params: ListingsFilter = {}) =>
    api.get<any>('/listings', { params }).then((r) => ({
      data: r.data.data.map(normalizeListing),
      total: r.data.meta.total,
      page: r.data.meta.page,
      limit: r.data.meta.limit,
    }) as PaginatedResponse<Listing>),

  getById: (id: string) =>
    api.get<Listing>(`/listings/${id}`).then((r) => normalizeListing(r.data)),
}

function normalizeListing(listing: any): Listing {
  const seatParts = String(listing.seatInfo ?? '').split(',').map((part) => part.trim())
  return {
    ...listing,
    price: listing.price ?? listing.salePrice,
    section: listing.section ?? seatParts[0] ?? undefined,
    row: listing.row ?? seatParts[1] ?? undefined,
    seat: listing.seat ?? seatParts[2] ?? undefined,
    seller: listing.seller ? {
      ...listing.seller,
      rating: listing.seller.rating ?? listing.seller.ratingAvg ?? 0,
      reviewCount: listing.seller.reviewCount ?? 0,
      verified: listing.seller.verified ?? listing.seller.kycStatus === 'verified',
      dealCount: listing.seller.dealCount ?? listing.seller.dealsCount ?? 0,
    } : listing.seller,
  }
}
