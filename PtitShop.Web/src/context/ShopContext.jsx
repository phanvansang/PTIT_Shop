import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '@/lib/api'

const ShopContext = createContext(null)

function readUser() {
  try { return JSON.parse(localStorage.getItem('ptit_user') || 'null') } catch { return null }
}

function readGuestCart() {
  try { return JSON.parse(localStorage.getItem('ptit_guest_cart') || '{"items":[],"totalItems":0,"totalAmount":0}') } catch { return { items: [], totalItems: 0, totalAmount: 0 } }
}

function summarizeCart(items) {
  return { items, totalItems: items.reduce((sum, item) => sum + item.quantity, 0), totalAmount: items.reduce((sum, item) => sum + item.subtotal, 0) }
}

export function ShopProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('ptit_token'))
  const [user, setUser] = useState(readUser)
  const [cart, setCart] = useState(() => localStorage.getItem('ptit_token') ? { items: [], totalItems: 0, totalAmount: 0 } : readGuestCart())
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

  const acceptSession = useCallback(async (result) => {
    let cartMergeFailedCount = 0
    if (result.user.role === 'Customer') {
      const guestCart = readGuestCart()
      for (const item of guestCart.items || []) {
        try {
          await apiRequest('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: item.productId, quantity: item.quantity }) }, result.token)
        } catch { cartMergeFailedCount += 1 }
      }
      try {
        setCart(await apiRequest('/api/cart', {}, result.token))
        localStorage.removeItem('ptit_guest_cart')
      } catch { /* Keep the guest cart so it can be recovered if the cart API is unavailable. */ }
    }
    localStorage.setItem('ptit_token', result.token)
    localStorage.setItem('ptit_user', JSON.stringify(result.user))
    setToken(result.token)
    setUser(result.user)
    return { cartMergeFailedCount }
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

  const addProductToCart = useCallback(async (product, quantity = 1) => {
    if (user?.role === 'Customer' && token) {
      const next = await apiRequest('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity }) }, token)
      setCart(next)
      return next
    }
    if (user && user.role !== 'Customer') throw new Error('Tài khoản quản trị không thể sử dụng giỏ hàng.')
    const current = readGuestCart()
    const productId = Number(product.id)
    const existing = current.items.find(item => item.productId === productId)
    const nextQuantity = (existing?.quantity || 0) + quantity
    const stockQuantity = Number(product.stockQuantity ?? existing?.stockQuantity ?? 0)
    if (nextQuantity > stockQuantity) throw new Error(stockQuantity > 0 ? `Chỉ còn ${stockQuantity} sản phẩm trong kho.` : 'Sản phẩm hiện đã hết hàng.')
    const item = {
      id: `guest-${productId}`,
      productId,
      productName: product.name || existing?.productName || 'Sản phẩm',
      sku: product.sku || existing?.sku || '',
      categoryIcon: product.categoryIcon || existing?.categoryIcon || '🏠',
      unitPrice: Number(product.price ?? existing?.unitPrice ?? 0),
      quantity: nextQuantity,
      stockQuantity,
      imageUrl: product.imageUrl || existing?.imageUrl || null,
    }
    item.subtotal = item.unitPrice * item.quantity
    const items = existing ? current.items.map(currentItem => currentItem.productId === productId ? item : currentItem) : [...current.items, item]
    const next = summarizeCart(items)
    localStorage.setItem('ptit_guest_cart', JSON.stringify(next))
    setCart(next)
    return next
  }, [token, user])

  const updateCartItem = useCallback(async (item, quantity) => {
    if (user?.role === 'Customer' && token) {
      const next = quantity <= 0
        ? await apiRequest(`/api/cart/items/${item.id}`, { method: 'DELETE' }, token)
        : await apiRequest(`/api/cart/items/${item.id}`, { method: 'PUT', body: JSON.stringify({ quantity }) }, token)
      setCart(next)
      return next
    }
    const productId = Number(item.productId)
    const existing = cart.items.find(cartItem => cartItem.productId === productId)
    if (quantity > Number(existing?.stockQuantity ?? item.stockQuantity ?? 0)) {
      const available = Number(existing?.stockQuantity ?? item.stockQuantity ?? 0)
      throw new Error(available > 0 ? `Chỉ còn ${available} sản phẩm trong kho.` : 'Sản phẩm hiện đã hết hàng.')
    }
    const items = quantity <= 0
      ? cart.items.filter(cartItem => cartItem.productId !== productId)
      : cart.items.map(cartItem => cartItem.productId === productId ? { ...cartItem, quantity, subtotal: cartItem.unitPrice * quantity } : cartItem)
    const next = summarizeCart(items)
    localStorage.setItem('ptit_guest_cart', JSON.stringify(next))
    setCart(next)
    return next
  }, [cart.items, token, user?.role])

  const clearCart = useCallback(async () => {
    if (user?.role === 'Customer' && token) await apiRequest('/api/cart', { method: 'DELETE' }, token)
    localStorage.removeItem('ptit_guest_cart')
    const empty = { items: [], totalItems: 0, totalAmount: 0 }
    setCart(empty)
    return empty
  }, [token, user])

  const toggleCompare = useCallback((id, categoryId = null) => {
    const productId = Number(id)
    const normalizedCategoryId = categoryId == null ? null : Number(categoryId)
    let next
    if (compareIds.includes(productId)) {
      next = compareIds.filter(item => item !== productId)
      const selectedCategories = JSON.parse(localStorage.getItem('ptit_compare_categories') || '{}')
      delete selectedCategories[String(productId)]
      localStorage.setItem('ptit_compare_categories', JSON.stringify(selectedCategories))
      notify('Đã bỏ khỏi danh sách so sánh.', 'info')
    } else {
      if (compareIds.length >= 4) { notify('Chỉ so sánh tối đa 4 sản phẩm.', 'error'); return }
      if (normalizedCategoryId != null) {
        const selectedCategories = JSON.parse(localStorage.getItem('ptit_compare_categories') || '{}')
        const existingCategoryId = compareIds.length > 0 ? selectedCategories[String(compareIds[0])] : null
        if (existingCategoryId != null && Number(existingCategoryId) !== normalizedCategoryId) {
          notify('Chỉ có thể so sánh các sản phẩm cùng danh mục.', 'error')
          return
        }
        selectedCategories[String(productId)] = normalizedCategoryId
        localStorage.setItem('ptit_compare_categories', JSON.stringify(selectedCategories))
      }
      next = [...compareIds, productId]
      notify('Đã thêm vào danh sách so sánh.')
    }
    localStorage.setItem('ptit_compare', JSON.stringify(next))
    setCompareIds(next)
  }, [compareIds, notify])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (token && user?.role === 'Customer') refreshCart().catch(() => {})
  }, [token, user?.role, refreshCart])

  useEffect(() => {
    const onUnauthorized = () => {
      if (!localStorage.getItem('ptit_token')) return
      logout()
      notify('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'info')
    }
    window.addEventListener('ptit:unauthorized', onUnauthorized)
    return () => window.removeEventListener('ptit:unauthorized', onUnauthorized)
  }, [logout, notify])

  const value = useMemo(() => ({ token, user, setUser, acceptSession, logout, request, cart, setCart, refreshCart, addProductToCart, updateCartItem, clearCart, compareIds, setCompareIds, toggleCompare, notify, toasts, dismissToast }), [token, user, acceptSession, logout, request, cart, refreshCart, addProductToCart, updateCartItem, clearCart, compareIds, toggleCompare, notify, toasts, dismissToast])
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

/* oxlint-disable react/only-export-components */
export function useShop() {
  const value = useContext(ShopContext)
  if (!value) throw new Error('useShop must be used inside ShopProvider')
  return value
}
