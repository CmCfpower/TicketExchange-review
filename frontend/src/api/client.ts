import axios, { InternalAxiosRequestConfig } from 'axios'

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1',
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let isRefreshing = false
let refreshQueue: Array<(ok: boolean) => void> = []

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config as RetryableConfig
    if (err.response?.status !== 401 || original._retried) {
      return Promise.reject(err)
    }

    if (original.url?.includes('/auth/refresh')) {
      window.location.href = `/login?return_url=${encodeURIComponent(window.location.pathname)}`
      return Promise.reject(err)
    }

    original._retried = true

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshQueue.push((ok) => ok ? resolve(api(original)) : reject(err))
      })
    }

    isRefreshing = true
    try {
      const refreshToken = localStorage.getItem('refreshToken')
      if (!refreshToken) throw err

      const { data } = await api.post('/auth/refresh', { refreshToken })
      localStorage.setItem('accessToken', data.accessToken)
      localStorage.setItem('refreshToken', data.refreshToken)
      refreshQueue.forEach((cb) => cb(true))
      return api(original)
    } catch {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('refreshToken')
      refreshQueue.forEach((cb) => cb(false))
      window.location.href = `/login?return_url=${encodeURIComponent(window.location.pathname)}`
      return Promise.reject(err)
    } finally {
      isRefreshing = false
      refreshQueue = []
    }
  },
)
