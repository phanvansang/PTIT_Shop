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
  if (!response.ok) {
    if (response.status === 401 && token) window.dispatchEvent(new CustomEvent('ptit:unauthorized'))
    const fallback = response.status === 401
      ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'
      : response.status === 403
        ? 'Tài khoản đã bị khóa hoặc bạn không có quyền thực hiện thao tác này.'
        : `Lỗi ${response.status}`
    const validationMessage = data?.errors
      ? Object.values(data.errors).flat().join(' ')
      : null
    throw new ApiError(data?.message || validationMessage || fallback, response.status)
  }
  return data
}

export const money = value => `${Number(value || 0).toLocaleString('vi-VN')} ₫`
