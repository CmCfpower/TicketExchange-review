import { api } from './client'

export interface Notification {
  id: string
  type: string
  title: string
  body: string
  isRead: boolean
  createdAt: string
}

export const notificationsApi = {
  getAll: (page = 1, limit = 20) =>
    api.get<{ data: Notification[]; meta: { total: number; page: number; limit: number } }>(
      '/notifications',
      { params: { page, limit } },
    ).then((r) => r.data),

  getUnreadCount: () =>
    api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data.count),

  markRead: (ids: string[]) =>
    api.post('/notifications/mark-read', { ids }),
}
