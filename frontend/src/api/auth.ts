import { api } from './client'
import { User } from './types'

interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

const normalizeUser = (user: any): User => ({
  id: user.id,
  name: user.name ?? user.phone ?? '',
  email: user.email ?? '',
  phone: user.phone,
  verified: user.kycStatus === 'verified',
  role: user.role,
})

export const authApi = {
  me: () =>
    api.get<User>('/auth/me').then((r) => normalizeUser(r.data)),

  loginWithPhone: (phone: string, code: string) =>
    api.post<AuthTokens>('/auth/phone/verify', { phone, code }).then((r) => {
      localStorage.setItem('accessToken', r.data.accessToken)
      localStorage.setItem('refreshToken', r.data.refreshToken)
      return r.data
    }),

  sendOtp: (phone: string, consent = true) =>
    api.post('/auth/phone/send-otp', { phone, consent }),

  logout: () =>
    api.post('/auth/logout').finally(() => {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('refreshToken')
    }),
}
