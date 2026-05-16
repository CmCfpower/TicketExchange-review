import { api } from './client'

export interface AdminStats {
  activeListings: number
  transactionsToday: number
  transactionsWeek: number
  openDisputes: number
  monthRevenue: number
}

export interface DailyMetric {
  date: string
  value: number
}

export interface AdminUser {
  id: string
  name: string
  phone: string
  email?: string
  role: string
  kycStatus: string
  blocked: boolean
  blockedReason?: string
  createdAt: string
  disputeCount: number
  recentTransactions: AdminTransaction[]
}

export interface AdminDispute {
  id: string
  transactionId: string
  reason: 'not_scanned' | 'wrong_event' | 'not_delivered'
  status: 'open' | 'awaiting_seller' | 'under_review' | 'resolved' | 'resolved_buyer' | 'resolved_seller' | 'closed'
  createdAt: string
  deadline: string
  buyer: { id: string; name: string; phone: string; disputeCount: number }
  seller: { id: string; name: string; phone: string }
  listing: { id: string; title: string; price: number; fileHash: string }
  totalAmount: number
  buyerEvidence: string[]
  sellerResponse?: string
  sellerFiles: string[]
  deliveryReceipt?: {
    ip: string
    timestamp: string
    deliveredHash: string
    fileHashMatch: boolean
  }
}

export interface AdminListing {
  id: string
  title: string
  seller: { id: string; name: string; phone: string }
  price: number
  nominalPrice: number
  status: string
  fileHash: string
  createdAt: string
}

export interface AdminTransaction {
  id: string
  buyer: { id: string; name: string; phone: string }
  seller: { id: string; name: string; phone: string }
  listing: { id: string; title: string }
  amount: number
  commission: number
  status: string
  createdAt: string
}

export interface BlacklistEntry {
  id: string
  type: 'phone' | 'email' | 'card_hash' | 'file_hash'
  value: string
  reason: string
  addedAt: string
  addedBy: string
}

export interface DisputeResolution {
  decision: 'refund_buyer' | 'reject_claim' | 'partial_refund'
  comment: string
  partialAmount?: number
}

interface AdminListResponse<T> {
  data: T[]
  meta?: {
    total: number
    page: number
    limit: number
  }
}

const mapDisputeResolution = (decision: DisputeResolution['decision']) => {
  if (decision === 'reject_claim') return 'reject'
  if (decision === 'partial_refund') return 'refund_partial'
  return decision
}

export const adminApi = {
  getStats: () =>
    api.get<AdminStats>('/admin/stats').then((r) => r.data),

  getChartData: () =>
    api.get<{ transactions: DailyMetric[]; disputes: DailyMetric[] }>('/admin/stats/chart').then((r) => r.data),

  getDisputes: (params?: { status?: string; from?: string; to?: string }) =>
    api.get<AdminDispute[] | AdminListResponse<AdminDispute>>('/admin/disputes', { params })
      .then((r) => Array.isArray(r.data) ? r.data : r.data.data),

  getDispute: (id: string) =>
    api.get<AdminDispute>(`/admin/disputes/${id}`).then((r) => r.data),

  resolveDispute: (id: string, resolution: DisputeResolution) =>
    api.post(`/admin/disputes/${id}/resolve`, {
      resolution: mapDisputeResolution(resolution.decision),
      adminComment: resolution.comment,
    }).then((r) => r.data),

  searchUsers: (query: string) =>
    api.get<AdminUser[]>('/admin/users', { params: { query } }).then((r) => r.data),

  getUser: (id: string) =>
    api.get<AdminUser>(`/admin/users/${id}`).then((r) => r.data),

  blockUser: (id: string, reason: string) =>
    api.post(`/admin/users/${id}/block`, { reason }).then((r) => r.data),

  unblockUser: (id: string) =>
    api.post(`/admin/users/${id}/unblock`).then((r) => r.data),

  getListings: (params?: { query?: string }) =>
    api.get<AdminListing[]>('/admin/listings', { params }).then((r) => r.data),

  removeListing: (id: string, reason: string) =>
    api.post(`/admin/listings/${id}/remove`, { reason }).then((r) => r.data),

  getTransactions: (params?: { status?: string; from?: string; to?: string; userId?: string }) =>
    api.get<AdminTransaction[]>('/admin/transactions', { params }).then((r) => r.data),

  manualPayout: (transactionId: string) =>
    api.post(`/admin/transactions/${transactionId}/manual-payout`).then((r) => r.data),

  getBlacklist: () =>
    api.get<BlacklistEntry[]>('/admin/blacklist').then((r) => r.data),

  addBlacklist: (entry: Omit<BlacklistEntry, 'id' | 'addedAt' | 'addedBy'>) =>
    api.post<BlacklistEntry>('/admin/blacklist', entry).then((r) => r.data),

  removeBlacklist: (id: string) =>
    api.delete(`/admin/blacklist/${id}`).then((r) => r.data),
}
