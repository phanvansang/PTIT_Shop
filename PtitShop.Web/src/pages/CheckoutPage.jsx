import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, LoaderCircle, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useShop } from '@/context/ShopContext'
import { money } from '@/lib/api'

export function CheckoutPage() {
  const { user, cart, setCart, request, notify } = useShop()
  const navigate = useNavigate()
  const [fields, setFields] = useState({ customerName: user?.fullName || '', customerPhone: user?.phone || '', shippingAddress: user?.address || '', paymentMethod: 'COD', note: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (!user) window.dispatchEvent(new CustomEvent('ptit:open-auth', { detail: { returnTo: '/checkout' } })) }, [user])

  if (!user) return <Navigate to="/cart" replace />
  if (user.role === 'Admin') return <Navigate to="/admin" replace />
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const order = await request('/api/orders', { method: 'POST', body: JSON.stringify(fields) })
      setCart({ items: [], totalItems: 0, totalAmount: 0 })
      notify(`Đặt hàng thành công! Mã đơn: ${order.orderCode}`)
      navigate('/orders', { state: { orderCode: order.orderCode } })
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const update = event => setFields(current => ({ ...current, [event.target.name]: event.target.value }))

  return <section className="account-page page-container">
    <div className="account-page-heading"><div><span className="section-kicker">HOÀN TẤT ĐƠN HÀNG</span><h1>Thông tin giao hàng</h1><p>Nhập thông tin nhận hàng và chọn phương thức thanh toán.</p></div><Link className="btn btn-outline" to="/cart"><ArrowLeft size={16} /> Quay lại giỏ hàng</Link></div>
    {!cart.items?.length ? <div className="account-page-empty"><ShoppingBag size={28} /><h2>Giỏ hàng đang trống</h2><p>Thêm sản phẩm vào giỏ trước khi đặt hàng.</p><Link className="btn btn-primary" to="/search">Khám phá sản phẩm</Link></div> : <div className="checkout-page-grid">
      <form className="shop-form checkout-page-form" onSubmit={submit}>
        <label>Họ tên người nhận<Input name="customerName" value={fields.customerName} onChange={update} required /></label>
        <label>Số điện thoại<Input name="customerPhone" value={fields.customerPhone} onChange={update} required /></label>
        <label>Địa chỉ nhận hàng<Input name="shippingAddress" value={fields.shippingAddress} onChange={update} required /></label>
        <label>Phương thức thanh toán<select className="form-control" name="paymentMethod" value={fields.paymentMethod} onChange={update}><option value="COD">Thanh toán khi nhận hàng</option><option value="BankTransfer">Chuyển khoản ngân hàng</option></select></label>
        <label>Ghi chú<textarea className="form-control" name="note" value={fields.note} onChange={update} rows="3" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>{busy && <LoaderCircle className="spin" size={17} />} Xác nhận đặt hàng</Button>
      </form>
      <aside className="checkout-summary"><h2>Đơn hàng của bạn</h2>{cart.items.map(item => <div className="checkout-summary-item" key={item.id}><span>{item.productName} <small>× {item.quantity}</small></span><strong>{money(item.subtotal ?? item.unitPrice * item.quantity)}</strong></div>)}<div className="checkout-summary-total"><span>Tổng thanh toán</span><strong>{money(cart.totalAmount)}</strong></div></aside>
    </div>}
  </section>
}
