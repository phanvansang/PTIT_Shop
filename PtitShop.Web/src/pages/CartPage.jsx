import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, LoaderCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useShop } from '@/context/ShopContext'
import { money } from '@/lib/api'

export function CartPage() {
  const { user, cart, refreshCart, updateCartItem, clearCart, notify } = useShop()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(user?.role === 'Customer')
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (user?.role !== 'Customer') return
    let active = true
    refreshCart().catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refreshCart, user?.role])

  if (user?.role === 'Admin') return <Navigate to="/admin" replace />

  function proceedToCheckout() {
    if (!user) {
      window.dispatchEvent(new CustomEvent('ptit:open-auth', { detail: { returnTo: '/checkout' } }))
      return
    }
    navigate('/checkout')
  }

  async function change(item, quantity) {
    setBusyId(item.id); setError('')
    try { await updateCartItem(item, quantity) } catch (err) { setError(err.message) } finally { setBusyId(null) }
  }
  async function clear() {
    if (!window.confirm('Bạn muốn xóa tất cả sản phẩm khỏi giỏ hàng?')) return
    try { await clearCart(); notify('Đã xóa toàn bộ giỏ hàng.') } catch (err) { setError(err.message) }
  }

  return <section className="account-page cart-page">
    <div className="account-page-heading"><div><span className="section-kicker">GIỎ HÀNG CỦA BẠN</span><h1>Giỏ hàng</h1><p>{cart.totalItems || 0} sản phẩm đang chờ bạn.</p></div><Link className="btn btn-outline" to="/search"><ArrowLeft size={16} /> Tiếp tục mua sắm</Link></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="account-page-loading"><LoaderCircle className="spin" /> Đang tải giỏ hàng…</div> : !(cart.items || []).length ? <div className="account-page-empty"><ShoppingBag size={28} /><h2>Giỏ hàng đang trống</h2><p>Thêm sản phẩm bạn yêu thích, rồi quay lại đây để đặt hàng.</p><Link className="btn btn-primary" to="/search">Khám phá sản phẩm</Link></div> : <div className="cart-page-grid">
      <div className="cart-page-items">{cart.items.map(item => <article className="cart-page-item" key={item.id}>
        <div className="cart-page-item-image">{item.imageUrl ? <img src={item.imageUrl} alt={item.productName} /> : <span>{item.categoryIcon || '▣'}</span>}</div>
        <div className="cart-page-item-info"><strong>{item.productName}</strong><span>Đơn giá: {money(item.unitPrice)}</span><div className="cart-page-quantity"><button type="button" aria-label="Giảm số lượng" disabled={busyId === item.id} onClick={() => change(item, item.quantity - 1)}><Minus size={15} /></button><span>{item.quantity}</span><button type="button" aria-label="Tăng số lượng" disabled={busyId === item.id} onClick={() => change(item, item.quantity + 1)}><Plus size={15} /></button><button className="cart-page-remove" type="button" disabled={busyId === item.id} onClick={() => change(item, 0)}><Trash2 size={15} /> Xóa</button></div></div>
        <strong className="cart-page-subtotal">{money(item.subtotal ?? item.unitPrice * item.quantity)}</strong>
      </article>)}</div>
      <aside className="cart-page-summary"><h2>Tóm tắt đơn hàng</h2><div><span>Tạm tính</span><strong>{money(cart.totalAmount)}</strong></div><div><span>Phí giao hàng</span><span>Tính khi xác nhận</span></div><div className="cart-page-total"><span>Tổng cộng</span><strong>{money(cart.totalAmount)}</strong></div><Button className="cart-page-checkout" onClick={proceedToCheckout}>Tiến hành đặt hàng</Button><button className="cart-page-clear" type="button" onClick={clear}>Xóa toàn bộ giỏ hàng</button></aside>
    </div>}
  </section>
}
