import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AirVent, Camera, CookingPot, Fan, GitCompareArrows, Home, Laptop, LayoutGrid, Lightbulb, LockKeyhole, Menu, Monitor, Refrigerator, Search, ShoppingCart, Smartphone, Speaker, Tv, UserRound, WashingMachine, Wind, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ShopProvider, useShop } from '@/context/ShopContext'
import { AdminPage } from '@/pages/AdminPage'
import { HomePage } from '@/pages/HomePage'
import { SearchPage } from '@/pages/SearchPage'
import { ProductDetailPage } from '@/pages/ProductDetailPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { CartPage } from '@/pages/CartPage'
import { PolicyPage } from '@/pages/PolicyPage'
import { ShopDialogs } from '@/components/ShopDialogs'
import { ToastStack } from '@/components/ToastStack'

function StoreLayout() {
  const [modal, setModal] = useState('')
  const [productId, setProductId] = useState(null)
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState([])
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const [authReturnTo, setAuthReturnTo] = useState('')
  const [announcementVisible, setAnnouncementVisible] = useState(() => sessionStorage.getItem('ptit_announcement_hidden_v1') !== '1')
  const { user, logout, cart, compareIds, request } = useShop()
  const navigate = useNavigate()
  const location = useLocation()
  const admin = user?.role === 'Admin'

  const openProduct = useCallback(id => navigate(`/products/${id}`), [navigate])
  const submitSearch = event => {
    event.preventDefault()
    const query = search.trim()
    if (query) navigate(`/search?q=${encodeURIComponent(query)}`)
  }
  const ui = useMemo(() => ({ modal, setModal, productId, setProductId, openProduct }), [modal, productId, openProduct])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setSearch(new URLSearchParams(location.search).get('q') || '')
  }, [location.pathname, location.search])
  useEffect(() => { let live = true; request('/api/categories').then(items => { if (live) setCategories(items) }).catch(() => {}); return () => { live = false } }, [request])
  useEffect(() => {
    if (!categoryMenuOpen) return
    const closeOnEscape = event => { if (event.key === 'Escape') setCategoryMenuOpen(false) }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [categoryMenuOpen])
  useEffect(() => {
    const closeAccount = event => { if (!event.target.closest('.account-menu')) setModal(current => current === 'account' ? '' : current) }
    const onEscape = event => { if (event.key === 'Escape') setModal(current => current === 'account' ? '' : current) }
    document.addEventListener('pointerdown', closeAccount)
    document.addEventListener('keydown', onEscape)
    return () => { document.removeEventListener('pointerdown', closeAccount); document.removeEventListener('keydown', onEscape) }
  }, [])
  useEffect(() => {
    const onOpenAuth = event => { setAuthReturnTo(event.detail?.returnTo || ''); setModal('auth') }
    const onOpenCart = () => setModal('cart')
    const onOpenCategories = () => setCategoryMenuOpen(true)
    let lastY = window.scrollY, distance = 0, direction = 0
    const handleScroll = () => {
      const current = Math.max(0, window.scrollY), delta = current - lastY
      lastY = current
      if (current <= 80) { document.body.classList.remove('header-hidden'); distance = 0; direction = 0; return }
      if (Math.abs(delta) < 1) return
      const nextDirection = Math.sign(delta)
      if (nextDirection !== direction) { direction = nextDirection; distance = 0 }
      distance += Math.abs(delta)
      if (distance >= 8) { document.body.classList.toggle('header-hidden', direction > 0); distance = 0 }
    }
    const revealHeader = () => { document.body.classList.remove('header-hidden'); lastY = Math.max(0, window.scrollY); distance = 0; direction = 0 }
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('ptit:open-auth', onOpenAuth)
    window.addEventListener('ptit:open-cart', onOpenCart)
    window.addEventListener('ptit:open-categories', onOpenCategories)
    window.addEventListener('ptit:reveal-header', revealHeader)
    const params = new URLSearchParams(location.search)
    const productId = Number(params.get('productId')) || 0
    const intent = params.has('auth') ? 'auth' : params.has('cart') ? 'cart' : params.has('compare') ? 'compare' : ''
    // oxlint-disable-next-line react/set-state-in-effect
    if (productId) openProduct(productId)
    // oxlint-disable-next-line react/set-state-in-effect
    else if (intent) setModal(intent)
    if (productId || intent) window.history.replaceState(null, '', location.pathname)
    return () => { window.removeEventListener('scroll', handleScroll); window.removeEventListener('ptit:open-auth', onOpenAuth); window.removeEventListener('ptit:open-cart', onOpenCart); window.removeEventListener('ptit:open-categories', onOpenCategories); window.removeEventListener('ptit:reveal-header', revealHeader); document.body.classList.remove('header-hidden') }
  }, [location.pathname, location.search, openProduct])

  return <div className="store-app">
    {announcementVisible && <div className="announcement-bar"><span className="announcement-campaign">ƯU ĐÃI PTIT HOME</span><strong>Ngày hội tiện nghi</strong><span className="announcement-copy">Giá tốt đang có trên nhiều sản phẩm gia dụng</span><Link to="/search">Khám phá ngay <span aria-hidden="true">→</span></Link><button type="button" className="announcement-close" aria-label="Đóng thông báo ưu đãi PTIT Home" onClick={() => { sessionStorage.setItem('ptit_announcement_hidden_v1', '1'); setAnnouncementVisible(false) }}><X size={16} /></button></div>}
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand-logo" aria-label="PTIT Home, trang chủ"><img className="brand-mark brand-logo-image" src="/ptit-home-logo.svg" alt="" /><span className="brand-copy"><span className="brand-name">PTIT</span><span className="brand-name-sub">HOME</span><small>ĐỒ GIA DỤNG &amp; ĐIỆN MÁY</small></span></Link>
        <Button type="button" className="header-category-trigger" aria-expanded={categoryMenuOpen} aria-controls="headerCategoryPanel" onClick={() => setCategoryMenuOpen(value => !value)}><Menu size={19} /><span>Danh mục</span></Button>
        <form className="search-box" onSubmit={submitSearch} role="search" aria-label="Tìm sản phẩm">
          <Search className="search-icon" aria-hidden="true" size={19} />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tên, thương hiệu hoặc SKU: mã sản phẩm" aria-label="Tìm sản phẩm" />
          <Button type="submit" disabled={!search.trim()} aria-disabled={!search.trim()}>Tìm kiếm</Button>
        </form>
        <div className="nav-actions">
          {!admin && <Button className="btn btn-outline" aria-label={`So sánh, ${compareIds.length} sản phẩm`} onClick={() => setModal('compare')}><GitCompareArrows size={17} /><span>So sánh</span><Badge className="badge-count">{compareIds.length}</Badge></Button>}
          {!admin && <Button className="btn btn-soft" aria-label={`Giỏ hàng, ${cart.totalItems || 0} sản phẩm`} onClick={() => navigate('/cart')}><ShoppingCart size={17} /><span>Giỏ hàng</span><Badge className="badge-count">{cart.totalItems || 0}</Badge></Button>}
          <div className="account-menu">
            <Button className="account-menu-trigger" aria-label="Mở menu tài khoản" aria-expanded={modal === 'account'} aria-haspopup="menu" onClick={() => setModal(modal === 'account' ? '' : 'account')}><UserRound size={20} /><span className="account-menu-label">{user ? (admin ? 'Quản trị viên' : user.fullName || user.username) : 'Tài khoản'}</span></Button>
            {modal === 'account' && <div className="account-dropdown" role="menu">
              <div className="account-menu-identity"><strong>{user ? (admin ? 'Quản trị viên' : user.fullName) : 'Chào mừng bạn'}</strong><small>{user?.email || 'Đăng nhập để quản lý tài khoản và đơn hàng'}</small></div>
              {user && !admin && <><button role="menuitem" onClick={() => setModal('profile')}>Thông tin tài khoản</button><Link role="menuitem" to="/orders" onClick={() => setModal('')}>Đơn mua</Link></>}
              {admin && <Link role="menuitem" to="/admin" onClick={() => setModal('')}>Trang quản trị</Link>}
              {!user && <button role="menuitem" onClick={() => setModal('auth')}>Đăng nhập / Đăng ký</button>}
              {user && <button role="menuitem" className="account-logout-item" onClick={() => { logout(); setModal(''); notifyLogout() }}>Đăng xuất</button>}
            </div>}
          </div>
        </div>
      </div>
    </header>
    {categoryMenuOpen && <div className="category-nav-layer"><button type="button" className="category-nav-scrim" aria-label="Đóng danh mục" onClick={() => setCategoryMenuOpen(false)} /><aside className="category-nav-panel" id="headerCategoryPanel" role="dialog" aria-modal="true" aria-labelledby="headerCategoryTitle"><header className="category-nav-header"><div><span className="section-kicker">PTIT SHOP</span><h2 id="headerCategoryTitle">Danh mục sản phẩm</h2></div><button type="button" className="category-nav-close" aria-label="Đóng danh mục" onClick={() => setCategoryMenuOpen(false)}><X size={20} /></button></header><nav className="category-nav-list" aria-label="Danh sách danh mục"><button type="button" className="category-nav-item" onClick={() => { setCategoryMenuOpen(false); navigate('/search') }}><span className="category-nav-icon"><LayoutGrid size={19} /></span><strong>Tất cả sản phẩm</strong></button>{categories.map(category => { const Icon = categoryIconFor(category.name); return <button type="button" key={category.id} className="category-nav-item" onClick={() => { setCategoryMenuOpen(false); navigate(`/search?categoryId=${encodeURIComponent(category.id)}`) }}><span className="category-nav-icon"><Icon size={19} /></span><strong>{category.name}</strong><span>{Number(category.productCount || 0).toLocaleString('vi-VN')}</span></button> })}</nav></aside></div>}
    <main><Outlet context={ui} /></main>
    <footer className="store-footer">
      <div className="footer-brand"><img className="footer-logo" src="/ptit-home-logo.svg" alt="PTIT Home" /><div><strong>PTIT HOME</strong><p>Đồ gia dụng chọn lọc · Mua sắm an tâm</p><small>Giải pháp tiện nghi cho mọi gia đình Việt.</small></div></div>
      <div className="footer-column"><h3>Liên hệ</h3><a href="tel:19001234">Hotline: 1900 1234</a><a href="mailto:care@ptithome.vn">care@ptithome.vn</a><span>08:00 – 22:00, mỗi ngày</span></div>
      <div className="footer-column"><h3>Hỗ trợ khách hàng</h3><Link to="/search">Tìm sản phẩm</Link><Link to="/cart">Giỏ hàng</Link><Link to="/orders">Tra cứu đơn hàng</Link></div>
      <div className="footer-column"><h3>Quy định</h3><Link to="/policies/purchase">Chính sách mua hàng</Link><Link to="/policies/shipping">Giao hàng &amp; đổi trả</Link><Link to="/policies/privacy">Bảo mật thông tin</Link></div>
    </footer>
    <ShopDialogs {...ui} authReturnTo={authReturnTo} clearAuthReturnTo={() => setAuthReturnTo('')} />
    <ToastStack />
  </div>
}

function categoryIconFor(name) {
  const value = String(name || '').toLocaleLowerCase('vi-VN')
  if (/điều hòa|máy lạnh/.test(value)) return AirVent
  if (/quạt/.test(value)) return Fan
  if (/tủ lạnh/.test(value)) return Refrigerator
  if (/máy giặt|máy sấy/.test(value)) return WashingMachine
  if (/camera/.test(value)) return Camera
  if (/đèn|bóng/.test(value)) return Lightbulb
  if (/điện thoại/.test(value)) return Smartphone
  if (/laptop|máy tính/.test(value)) return Laptop
  if (/màn hình/.test(value)) return Monitor
  if (/loa/.test(value)) return Speaker
  if (/khóa/.test(value)) return LockKeyhole
  if (/tivi|tv/.test(value)) return Tv
  if (/bếp|nồi|gia dụng/.test(value)) return CookingPot
  if (/máy hút bụi|robot/.test(value)) return Wind
  if (/bình|nước/.test(value)) return AirVent
  return Home
}

function notifyLogout() {
  window.dispatchEvent(new CustomEvent('ptit:toast', { detail: { message: 'Đã đăng xuất.', type: 'info' } }))
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) { target.scrollIntoView(); return }
    }
    window.scrollTo(0, 0)
    window.dispatchEvent(new CustomEvent('ptit:reveal-header'))
  }, [pathname, hash])
  return null
}

function AppRoutes() {
  const { user } = useShop()
  return <Routes>
    <Route element={<StoreLayout />}>
      <Route index element={<HomePage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="search.html" element={<SearchPage />} />
      <Route path="products/:id" element={<ProductDetailPage />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="checkout" element={<CheckoutPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="policies/:policy" element={<PolicyPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
    <Route path="admin/login" element={user?.role === 'Admin' ? <Navigate to="/admin" replace /> : <><AdminPage /><ToastStack /></>} />
    <Route path="admin" element={user?.role === 'Customer' ? <Navigate to="/" replace /> : !user ? <Navigate to="/admin/login" replace /> : <><AdminPage /><ToastStack /></>} />
    <Route path="admin.html" element={user?.role === 'Customer' ? <Navigate to="/" replace /> : !user ? <Navigate to="/admin/login" replace /> : <><AdminPage /><ToastStack /></>} />
  </Routes>
}

export default function App() {
  return <ShopProvider><BrowserRouter><ScrollToTop /><AppRoutes /></BrowserRouter></ShopProvider>
}
