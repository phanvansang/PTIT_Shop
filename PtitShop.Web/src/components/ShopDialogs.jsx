import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, LoaderCircle, ShoppingCart, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { money } from '@/lib/api'
import { useShop } from '@/context/ShopContext'

const isSourcePriceLabel = label => /giá tại nguồn/i.test(String(label || ''))

function Modal({ open, onOpenChange, title, description, children, size = '' }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className={`shop-dialog ${size}`}>
      <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
}

function AuthDialog({ open, close, request, acceptSession, notify, authReturnTo, clearAuthReturnTo }) {
  const [tab, setTab] = useState('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState({ usernameOrEmail: '', password: '', fullName: '', username: '', email: '', phone: '' })
  const navigate = useNavigate()
  const update = event => setFields(s => ({ ...s, [event.target.name]: event.target.value }))
  function startRegistration() {
    setTab('register')
    setError('')
    setFields(current => ({ ...current, fullName: '', username: '', email: '', phone: '', password: '' }))
  }
  function dismiss() {
    setTab('login')
    setError('')
    setFields(current => ({ ...current, password: '' }))
    close()
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const registering = tab === 'register'
      const result = tab === 'login'
        ? await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ usernameOrEmail: fields.usernameOrEmail, password: fields.password }) })
        : await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ fullName: fields.fullName, username: fields.username, email: fields.email, password: fields.password, phone: fields.phone }) })
      const session = await acceptSession(result)
      if (registering) setFields(current => ({ ...current, usernameOrEmail: current.username || current.email, password: '' }))
      if (result.user.role === 'Admin') { dismiss(); clearAuthReturnTo(); navigate('/admin'); return }
      dismiss(); notify(registering ? 'Đăng ký thành công, bạn đã đăng nhập.' : `Chào mừng ${result.user.fullName}!`)
      if (session.cartMergeFailedCount) notify(`${session.cartMergeFailedCount} sản phẩm không thể đồng bộ vào giỏ do hết hàng hoặc đã ngừng bán.`, 'info')
      if (authReturnTo) { navigate(authReturnTo); clearAuthReturnTo() }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return <Modal open={open} onOpenChange={value => { if (!value) dismiss() }} title="Đăng nhập PTIT Shop" description="Đăng nhập hoặc tạo tài khoản để đặt hàng và theo dõi đơn mua." size="auth-dialog">
    <div className="auth-tabs"><Button variant={tab === 'login' ? 'default' : 'outline'} onClick={() => { setTab('login'); setError('') }}>Đăng nhập</Button><Button variant={tab === 'register' ? 'default' : 'outline'} onClick={startRegistration}>Đăng ký</Button></div>
    <form className="shop-form" onSubmit={submit} autoComplete="on">
      {tab === 'register' && <><label>Họ và tên<Input name="fullName" value={fields.fullName} onChange={update} autoComplete="name" required /></label><label>Tên đăng nhập<Input name="username" value={fields.username} onChange={update} autoComplete="username" minLength={3} required /></label><label>Email<Input name="email" type="email" value={fields.email} onChange={update} autoComplete="email" required /></label></>}
      {tab === 'login' && <label>Tên đăng nhập hoặc Email<Input name="usernameOrEmail" value={fields.usernameOrEmail} onChange={update} autoComplete="username" required /></label>}
      <label>Mật khẩu<Input name="password" type="password" value={fields.password} onChange={update} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} minLength={tab === 'register' ? 6 : undefined} required /></label>
      {tab === 'register' && <label>Số điện thoại<Input name="phone" type="tel" value={fields.phone} onChange={update} autoComplete="tel" inputMode="tel" pattern="[0-9+() .-]{7,20}" title="Nhập số điện thoại hợp lệ (chỉ gồm chữ số và ký tự +, -, khoảng trắng)." /></label>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy} className="btn btn-primary auth-submit">{busy && <LoaderCircle className="spin" size={17} />}{tab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</Button>
    </form>
  </Modal>
}

function ProductDialog({ open, productId, close, request, compareIds, toggleCompare, addToCart, user, notify, setModal }) {
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  useEffect(() => {
    if (!open || !productId) return
    // oxlint-disable-next-line react/set-state-in-effect
    setProduct(null); setError(''); setLoading(true)
    request(`/api/products/${productId}`).then(setProduct).catch(err => setError(err.message)).finally(() => setLoading(false))
  }, [open, productId, request])
  async function submitReview(event) {
    event.preventDefault()
    if (!user) { setModal('auth'); return }
    try {
      await request(`/api/products/${productId}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(rating), comment }) })
      notify('Cảm ơn bạn đã đánh giá!')
      setComment('')
      const latest = await request(`/api/products/${productId}`)
      setProduct(latest)
    } catch (err) { notify(err.message, 'error') }
  }
  const grouped = useMemo(() => {
    const seen = new Set()
    return (product?.specs || []).reduce((acc, spec) => {
      const field = String(spec.fieldName || '').trim().toLocaleLowerCase('vi-VN')
      const value = String(spec.value || '').trim().toLocaleLowerCase('vi-VN')
      if (isSourcePriceLabel(field)) return acc
      const key = `${field}|${value}`
      if (field && value && seen.has(key)) return acc
      if (field && value) seen.add(key)
      ;(acc[spec.sectionName || 'Thông số kỹ thuật'] ||= []).push(spec)
      return acc
    }, {})
  }, [product])
  const metrics = useMemo(() => (product?.scoreMetrics || []).filter(metric => !isSourcePriceLabel(metric.label)), [product])
  return <Modal open={open} onOpenChange={value => { if (!value) close() }} title={product?.name || 'Chi tiết sản phẩm'} size="product-dialog">
    {loading && <div className="dialog-loading"><LoaderCircle className="spin" /> Đang tải thông tin sản phẩm…</div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {product && <div className="product-detail-content">
      <div className="detail-top">
        <div className="detail-image">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <span>Hình ảnh đang cập nhật</span>}</div>
        <div className="detail-summary">
          <p className="eyebrow">{product.categoryIcon} {product.categoryName} · {product.brandName || 'Đồ gia dụng'} · SKU {product.sku}</p>
          <div className="detail-price">{money(product.price)} {product.originalPrice > product.price && <del>{money(product.originalPrice)}</del>}</div>
          <p>{product.description}</p>
          <p className="detail-stock">{product.stockQuantity > 0 ? `Còn ${product.stockQuantity} sản phẩm` : 'Tạm hết hàng'} · Đã bán {Number(product.soldUnits || 0).toLocaleString('vi-VN')}</p>
          <div className="detail-actions"><Button onClick={() => addToCart(product)}><ShoppingCart size={17} /> Thêm vào giỏ hàng</Button><Button variant="outline" onClick={() => toggleCompare(product.id, product.categoryId)}>{compareIds.includes(product.id) ? 'Đã chọn so sánh' : 'Thêm so sánh'}</Button>{product.retailerUrl && <a className="btn btn-soft" href={product.retailerUrl} target="_blank" rel="noreferrer">Nguồn sản phẩm</a>}</div>
        </div>
      </div>
      {metrics.length > 0 && <div className="metric-grid">{metrics.map(metric => <div className="metric-box" key={metric.label}><div className="val">{metric.value}</div><div className="lbl">{metric.label}</div></div>)}</div>}
      <section><h3>Thông số kỹ thuật</h3>{Object.entries(grouped).length ? Object.entries(grouped).map(([section, rows]) => <div key={section}>{section.trim().toLocaleLowerCase('vi-VN') !== 'thông số kỹ thuật' && <h4>{section}</h4>}<table className="spec-table"><tbody>{rows.map((row, index) => <tr key={row.id ?? `${row.fieldName}-${index}`}><th>{row.fieldName}</th><td>{row.value}</td></tr>)}</tbody></table></div>) : <p>Chưa có thông số chi tiết.</p>}</section>
      <section className="review-section"><h3>Đánh giá khách hàng ({product.reviews?.length || 0})</h3><form className="review-form" onSubmit={submitReview}><select className="form-control" value={rating} onChange={e => setRating(e.target.value)}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} ★</option>)}</select><Input className="review-comment-input" value={comment} onChange={e => setComment(e.target.value)} placeholder="Viết nhận xét về sản phẩm…" required /><Button type="submit">Gửi đánh giá</Button></form>{product.reviews?.map(review => <article className="review-card" key={review.id}><strong>{review.userFullName}</strong><span>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</span><p>{review.comment}</p></article>)}</section>
    </div>}
  </Modal>
}

function CartDialog({ open, close, user, cart, updateCartItem, clearCart, notify }) {
  const navigate = useNavigate()
  async function change(item, quantity) {
    try { await updateCartItem(item, quantity) } catch (err) { notify(err.message, 'error') }
  }
  async function clear() {
    if (!window.confirm('Bạn muốn xóa tất cả sản phẩm khỏi giỏ hàng?')) return
    try { await clearCart(); notify('Đã xóa toàn bộ giỏ hàng.') } catch (err) { notify(err.message, 'error') }
  }
  function proceedToCheckout() {
    close()
    if (!user) {
      window.dispatchEvent(new CustomEvent('ptit:open-auth', { detail: { returnTo: '/checkout' } }))
      return
    }
    navigate('/checkout')
  }
  return <Modal open={open} onOpenChange={value => { if (!value) close() }} title="Giỏ hàng" size="cart-dialog">
    {!(cart.items || []).length ? <p className="empty-state">Giỏ hàng của bạn đang trống.</p> : <div className="cart-items">{cart.items.map(item => <article key={item.id} className="cart-item"><span className="cart-item-icon">{item.categoryIcon || '▣'}</span><div className="cart-item-info"><strong>{item.productName}</strong><b>{money(item.unitPrice)}</b><div className="quantity-control"><button onClick={() => change(item, item.quantity - 1)}>−</button><span>{item.quantity}</span><button onClick={() => change(item, item.quantity + 1)}>+</button><button className="remove-item" onClick={() => change(item, 0)}>Xóa</button></div></div></article>)}</div>}
    <div className="cart-footer"><div><span>Tổng cộng</span><strong>{money(cart.totalAmount)}</strong></div><div className="detail-actions"><Button variant="outline" disabled={!cart.items?.length} onClick={clear}>Xóa giỏ</Button><Button disabled={!cart.items?.length} onClick={proceedToCheckout}>Tiến hành đặt hàng <ArrowRight size={16} /></Button></div></div>
  </Modal>
}

function CompareDialog({ open, close, request, compareIds, setCompareIds, notify, addProductToCart }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open || !compareIds.length) {
      // oxlint-disable-next-line react/set-state-in-effect
      setItems([]); return
    }
    setError('')
    request(`/api/products/compare?ids=${compareIds.join(',')}`).then(setItems).catch(err => setError(err.message))
  }, [open, compareIds, request])
  const fields = [...new Set(items.flatMap(item => (item.specs || []).map(spec => spec.fieldName)))].slice(0, 12)
  function remove(id) {
    const next = compareIds.filter(item => item !== id)
    const selectedCategories = JSON.parse(localStorage.getItem('ptit_compare_categories') || '{}')
    delete selectedCategories[String(id)]
    localStorage.setItem('ptit_compare_categories', JSON.stringify(selectedCategories))
    localStorage.setItem('ptit_compare', JSON.stringify(next)); setCompareIds(next)
    if (!next.length) notify('Danh sách so sánh đã được xóa.', 'info')
  }
  async function addToCart(item) {
    try { await addProductToCart(item); notify(`Đã thêm vào giỏ hàng: ${item.name}`) } catch (err) { notify(err.message, 'error') }
  }
  function clearAll() {
    localStorage.removeItem('ptit_compare')
    localStorage.removeItem('ptit_compare_categories')
    setCompareIds([])
    setItems([])
    notify('Đã xóa toàn bộ sản phẩm so sánh.', 'info')
  }
  return <Modal open={open} onOpenChange={value => { if (!value) close() }} title="So sánh sản phẩm" size="compare-dialog">
    {error && <p className="form-error">{error}</p>}
    {!!compareIds.length && <div className="compare-toolbar"><strong>{compareIds.length} sản phẩm đã chọn</strong><button type="button" className="compare-clear-button" onClick={clearAll}>Xóa tất cả</button></div>}
    {!compareIds.length ? <p className="empty-state">Chưa chọn sản phẩm nào để so sánh. Chọn sản phẩm từ danh sách để bắt đầu.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Tiêu chí</th>{items.map(item => <th key={item.id}><button type="button" className="compare-product-link" onClick={() => { close(); navigate(`/products/${item.id}`) }}>{item.name}</button><div className="compare-product-actions"><button type="button" className="compare-add-cart-button" onClick={() => addToCart(item)}><ShoppingCart size={14} /> Thêm giỏ</button><button type="button" className="compare-remove-button" aria-label={`Xóa ${item.name} khỏi danh sách so sánh`} onClick={() => remove(item.id)}>× Xóa</button></div></th>)}</tr></thead><tbody>{[['Giá bán', p => money(p.price)], ['Danh mục', p => p.categoryName], ['Thương hiệu', p => p.brandName || '—'], ['Điểm kỹ thuật', p => p.score ?? '—'], ['P/P', p => p.ppScore ?? '—'], ['Xếp hạng', p => p.rank ? `#${p.rank}` : '—']].concat(fields.map(field => [field, p => p.specs?.find(s => s.fieldName === field)?.value || '—'])).map(([label, get]) => <tr key={label}><th>{label}</th>{items.map(item => <td key={item.id}>{get(item)}</td>)}</tr>)}</tbody></table></div>}
  </Modal>
}

function ProfileDialog({ open, close, request, user, setUser, notify }) {
  const [profile, setProfile] = useState({ fullName: '', phone: '', address: '' })
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) request('/api/auth/me').then(value => { setUser(value); setProfile({ fullName: value.fullName || '', phone: value.phone || '', address: value.address || '' }) }).catch(err => notify(err.message, 'error')) }, [open, request, setUser, notify])
  async function saveProfile(event) {
    event.preventDefault(); setBusy(true)
    try { const result = await request('/api/auth/profile', { method: 'PUT', body: JSON.stringify({ fullName: profile.fullName.trim(), phone: profile.phone.trim() || null, address: profile.address.trim() || null }) }); setUser(result); localStorage.setItem('ptit_user', JSON.stringify(result)); notify('Đã cập nhật thông tin tài khoản.') } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }
  async function changePassword(event) {
    event.preventDefault(); setBusy(true)
    try { await request('/api/auth/change-password', { method: 'PUT', body: JSON.stringify(password) }); setPassword({ currentPassword: '', newPassword: '' }); notify('Đổi mật khẩu thành công.') } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }
  return <Modal open={open} onOpenChange={value => { if (!value) close() }} title="Thông tin tài khoản" description="Quản lý hồ sơ cá nhân và bảo mật tài khoản." size="auth-dialog account-dialog">
    <form className="shop-form account-profile-form" onSubmit={saveProfile}>
      <div className="account-section-heading"><span className="account-section-icon"><UserRound size={18} /></span><div><h3>Thông tin cá nhân</h3><p>Cập nhật thông tin liên hệ cho đơn hàng của bạn.</p></div></div>
      <div className="account-profile-fields">
        <label className="account-email-field">Email<Input value={user?.email || ''} readOnly /></label>
        <label>Họ và tên<Input value={profile.fullName} onChange={e => setProfile({ ...profile, fullName: e.target.value })} required /></label>
        <label>Số điện thoại<Input value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label>
        <label className="account-address-field">Địa chỉ<Input value={profile.address} onChange={e => setProfile({ ...profile, address: e.target.value })} /></label>
      </div>
      <Button className="account-save-button" type="submit" disabled={busy}>Lưu thông tin</Button>
    </form>
    <form className="shop-form password-form account-password-form" onSubmit={changePassword}>
      <div className="account-section-heading"><span className="account-section-icon"><KeyRound size={18} /></span><div><h3>Đổi mật khẩu</h3><p>Dùng mật khẩu mạnh, tối thiểu 6 ký tự.</p></div></div>
      <div className="account-password-fields">
        <label>Mật khẩu hiện tại<Input type="password" value={password.currentPassword} onChange={e => setPassword({ ...password, currentPassword: e.target.value })} required /></label>
        <label>Mật khẩu mới<Input type="password" value={password.newPassword} onChange={e => setPassword({ ...password, newPassword: e.target.value })} minLength={6} required /></label>
      </div>
      <Button className="account-password-button" type="submit" variant="outline" disabled={busy}>Đổi mật khẩu</Button>
    </form>
  </Modal>
}

export function ShopDialogs({ modal, setModal, productId, setProductId, authReturnTo, clearAuthReturnTo }) {
  const { user, request, acceptSession, notify, cart, addProductToCart, updateCartItem, clearCart, compareIds, setCompareIds, toggleCompare, setUser } = useShop()
  const close = () => setModal('')
  async function addToCart(product) {
    try {
      await addProductToCart(product)
      window.dispatchEvent(new CustomEvent('ptit:reveal-header')); notify(`Đã thêm vào giỏ hàng: ${product.name}`, 'success', { label: 'Xem giỏ hàng', onClick: () => setModal('cart') })
    } catch (err) { notify(err.message, 'error') }
  }
  return <>
    <AuthDialog open={modal === 'auth'} close={() => { close(); clearAuthReturnTo() }} request={request} acceptSession={acceptSession} notify={notify} authReturnTo={authReturnTo} clearAuthReturnTo={clearAuthReturnTo} />
    <ProductDialog open={modal === 'detail'} productId={productId} close={() => { close(); setProductId(null) }} request={request} compareIds={compareIds} toggleCompare={toggleCompare} addToCart={addToCart} user={user} notify={notify} setModal={setModal} />
    <CartDialog open={modal === 'cart'} close={close} user={user} cart={cart} updateCartItem={updateCartItem} clearCart={clearCart} notify={notify} />
    <CompareDialog open={modal === 'compare'} close={close} request={request} compareIds={compareIds} setCompareIds={setCompareIds} notify={notify} addProductToCart={addProductToCart} />
    <ProfileDialog open={modal === 'profile'} close={close} request={request} user={user} setUser={setUser} notify={notify} />
  </>
}
