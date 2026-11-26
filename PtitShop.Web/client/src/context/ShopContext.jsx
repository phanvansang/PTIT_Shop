import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '@/lib/api'

const ShopContext = createContext(null)

function readUser() {
  try { return JSON.parse(localStorage.getItem('ptit_user') || 'null') } catch { return null }
}

export function ShopProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('ptit_token'))
  const [user, setUser] = useState(readUser)
  const [cart, setCart] = useState({ items: [], totalItems: 0, totalAmount: 0 })
  const [compareIds, setCompareIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ptit_compare') || '[]').map(Number) } catch { return [] }
  })
  const [toasts, setToasts] = useState([])

  const request = useCallback((url, options = {}) => apiRequest(url, options, token), [token])
  const notify = useCallback((message, type = 'success', action = null) => {
    const id = Date.now() + Math.random()
    setToasts(items => [...items, { id, message, type, action }])
    window.setTimeout(() => setToasts(items => items.filter(item => item.id !== id)), 3200)
  }, [])
  const dismissToast = useCallback(id => setToasts(items => items.filter(item => item.id !== id)), [])

  const acceptSession = useCallback((result) => {
    localStorage.setItem('ptit_token', result.token)
    localStorage.setItem('ptit_user', JSON.stringify(result.user))
    setToken(result.token)
    setUser(result.user)
  }, [])
  const logout = useCallback(() => {
    localStorage.removeItem('ptit_token')
    localStorage.removeItem('ptit_user')
    setToken(null)
    setUser(null)
    setCart({ items: [], totalItems: 0, totalAmount: 0 })
  }, [])

  const refreshCart = useCallback(async () => {
    if (!token || user?.role !== 'Customer') return
    const result = await apiRequest('/api/cart', {}, token)
    setCart(result)
    return result
  }, [token, user?.role])

  const toggleCompare = useCallback(id => {
    const productId = Number(id)
    let next
    if (compareIds.includes(productId)) {
      next = compareIds.filter(item => item !== productId)
      notify('Đã bỏ khỏi danh sách so sánh.', 'info')
    } else {
      if (compareIds.length >= 4) { notify('Chỉ so sánh tối đa 4 sản phẩm.', 'error'); return }
      next = [...compareIds, productId]
      notify('Đã thêm vào danh sách so sánh.')
    }
    localStorage.setItem('ptit_compare', JSON.stringify(next))
    setCompareIds(next)
  }, [compareIds, notify])

  useEffect(() => {
    if (token && user?.role === 'Customer') refreshCart().catch(() => {})
  }, [token, user?.role, refreshCart])

  const value = useMemo(() => ({ token, user, setUser, acceptSession, logout, request, cart, setCart, refreshCart, compareIds, setCompareIds, toggleCompare, notify, toasts, dismissToast }), [token, user, acceptSession, logout, request, cart, refreshCart, compareIds, toggleCompare, notify, toasts, dismissToast])
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export function useShop() {
  const value = useContext(ShopContext)
  if (!value) throw new Error('useShop must be used inside ShopProvider')
  return value
}
