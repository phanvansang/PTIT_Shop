import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowRight, ClipboardList, LoaderCircle, PackageCheck } from 'lucide-react'
import { useShop } from '@/context/ShopContext'
import { money } from '@/lib/api'

export function OrdersPage() {
  const { user, request } = useShop()
  const location = useLocation()
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState({})
  useEffect(() => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('ptit:open-auth', { detail: { returnTo: '/orders' } }))
      return
    }
    if (user.role === 'Admin') return
    let active = true
    request('/api/orders/my').then(result => { if (active) setOrders(result) }).catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [request, user])
  if (!user) return <Navigate to="/" replace />
  if (user.role === 'Admin') return <Navigate to="/admin" replace />
  async function toggle(id) {
    if (expanded[id]) { setExpanded(current => ({ ...current, [id]: null })); return }
    try { const detail = await request(`/api/orders/${id}`); setExpanded(current => ({ ...current, [id]: detail })) } catch (err) { setError(err.message) }
  }

  return <section className="account-page page-container">
    <div className="account-page-heading"><div><span className="section-kicker">TÀI KHOẢN CỦA BẠN</span><h1>Đơn mua</h1><p>Theo dõi trạng thái và xem lại thông tin từng đơn hàng.</p></div><Link className="btn btn-outline" to="/search">Tiếp tục mua sắm <ArrowRight size={16} /></Link></div>
    {location.state?.orderCode && <div className="order-success-banner"><PackageCheck size={21} /><span>Đặt hàng thành công. Mã đơn của bạn là <strong>{location.state.orderCode}</strong>.</span></div>}
    {loading ? <div className="account-page-loading"><LoaderCircle className="spin" /> Đang tải đơn hàng…</div> : error ? <p className="form-error" role="alert">{error}</p> : orders.length === 0 ? <div className="account-page-empty"><ClipboardList size={28} /><h2>Bạn chưa có đơn hàng nào</h2><p>Các đơn hàng sau khi đặt sẽ xuất hiện tại đây.</p><Link className="btn btn-primary" to="/search">Khám phá sản phẩm</Link></div> : <div className="orders-page-list">{orders.map(order => <article className="order-card" key={order.id}>
      <div className="order-head"><strong>Mã đơn: {order.orderCode}</strong><span className={`status-pill status-${order.status}`}>{order.status}</span></div>
      <small>Ngày đặt: {new Date(order.createdAt).toLocaleString('vi-VN')} · Thanh toán: {order.paymentMethod}</small>
      <button className="link-button" type="button" onClick={() => toggle(order.id)}>{expanded[order.id] ? 'Ẩn chi tiết' : 'Xem chi tiết đơn'}</button>
      {expanded[order.id] && <div className="order-details"><p>Người nhận: {expanded[order.id].customerName} · {expanded[order.id].customerPhone}</p><p>Địa chỉ: {expanded[order.id].shippingAddress}</p>{expanded[order.id].items?.map(item => <div key={item.id}><span>{item.productName} × {item.quantity}</span><strong>{money(item.subtotal)}</strong></div>)}</div>}
      <b className="order-total">Tổng: {money(order.totalAmount)}</b>
    </article>)}</div>}
  </section>
}
