import { ListingStatus, TransactionStatus } from '@/components/ui'

export interface Seller {
  id: string
  name: string
  avatarUrl?: string
  rating: number
  reviewCount: number
  verified: boolean
  dealCount: number
}

export interface Listing {
  id: string
  title: string
  description?: string
  eventDate: string
  venue: string
  city: string
  category: 'concert' | 'sport' | 'theater' | 'standup' | 'other'
  price: number
  nominalPrice: number
  status: ListingStatus
  imageUrl?: string
  row?: string
  seat?: string
  section?: string
  seller: Seller
}

export interface Transaction {
  id: string
  listingId: string
  listing: Listing
  buyerId: string
  status: TransactionStatus
  price: number
  commission: number
  total: number
  claimsWindowEnd?: string
  deliveryDeadline?: string
  ticketAvailable: boolean
  createdAt: string
  updatedAt: string
}

export interface Dispute {
  id: string
  transactionId: string
  reason: 'not_scanned' | 'wrong_event' | 'not_delivered'
  description: string
  status: 'open' | 'under_review' | 'resolved_buyer' | 'resolved_seller' | 'closed'
  resolution?: string
  createdAt: string
}

export interface ListingsFilter {
  category?: string
  city?: string
  dateFrom?: string
  dateTo?: string
  priceMin?: number
  priceMax?: number
  page?: number
  limit?: number
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

export interface User {
  id: string
  name: string
  email: string
  phone?: string
  verified: boolean
  role: 'buyer' | 'seller' | 'admin'
}
