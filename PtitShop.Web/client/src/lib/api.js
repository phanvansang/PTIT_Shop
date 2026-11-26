export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(url, options = {}, token = localStorage.getItem('ptit_token')) {
  const headers = new Headers(options.headers || {})
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(url, { ...options, headers })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(data?.message || `Lỗi ${response.status}`, response.status)
  return data
}

export const money = value => `${Number(value || 0).toLocaleString('vi-VN')} ₫`
