import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { GitCompareArrows, Search, ShoppingCart, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ShopProvider, useShop } from '@/context/ShopContext'
import { AdminPage } from '@/pages/AdminPage'
import { HomePage } from '@/pages/HomePage'
import { SearchPage } from '@/pages/SearchPage'
import { ShopDialogs } from '@/components/ShopDialogs'
import { ToastStack } from '@/components/ToastStack'

function StoreLayout() {
  const [modal, setModal] = useState('')
  const [productId, setProductId] = useState(null)
  const [search, setSearch] = useState('')
  const { user, logout, cart, compareIds } = useShop()
  const navigate = useNavigate()
  const location = useLocation()
  const admin = user?.role === 'Admin'

  const openProduct = useCallback(id => { setProductId(id); setModal('detail') }, [])
  const submitSearch = event => {
    event.preventDefault()
    const query = search.trim()
    if (query) navigate(`/search?q=${encodeURIComponent(query)}`)
  }
  const ui = useMemo(() => ({ modal, setModal, productId, setProductId, openProduct }), [modal, productId, openProduct])

  useEffect(() => { setSearch(new URLSearchParams(location.search).get('q') || '') }, [location.pathname, location.search])
  useEffect(() => {
    const closeAccount = event => { if (!event.target.closest('.account-menu')) setModal(current => current === 'account' ? '' : current) }
    const onEscape = event => { if (event.key === 'Escape') setModal(current => current === 'account' ? '' : current) }
    document.addEventListener('pointerdown', closeAccount)
    document.addEventListener('keydown', onEscape)
    return () => { document.removeEventListener('pointerdown', closeAccount); document.removeEventListener('keydown', onEscape) }
  }, [])
  useEffect(() => {
    const onOpenAuth = () => setModal('auth')
    const onOpenCart = () => setModal('cart')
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
    window.addEventListener('ptit:reveal-header', revealHeader)
    const params = new URLSearchParams(location.search)
    const productId = Number(params.get('productId')) || 0
    const intent = params.has('auth') ? 'auth' : params.has('cart') ? 'cart' : params.has('compare') ? 'compare' : ''
    if (productId) openProduct(productId)
    else if (intent) setModal(intent)
    if (productId || intent) window.history.replaceState(null, '', location.pathname)
    return () => { window.removeEventListener('scroll', handleScroll); window.removeEventListener('ptit:open-auth', onOpenAuth); window.removeEventListener('ptit:open-cart', onOpenCart); window.removeEventListener('ptit:reveal-header', revealHeader); document.body.classList.remove('header-hidden') }
  }, [location.pathname, location.search, openProduct])

  return <div className="store-app">
    <div className="announcement-bar"><span>PTIT SHOP <i /> ĐỒ GIA DỤNG CHỌN LỌC</span><span>Xếp hạng minh bạch <b>·</b> So sánh dễ dàng</span></div>
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand-logo"><span className="brand-mark">P</span><span className="brand-copy">PTIT<span className="brand-name-sub">HOME</span><small>ĐỒ GIA DỤNG &amp; ĐIỆN MÁY</small></span></Link>
        <form className="search-box" onSubmit={submitSearch} role="search" aria-label="Tìm sản phẩm">
          <Search className="search-icon" aria-hidden="true" size={19} />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tên, thương hiệu hoặc SKU: mã sản phẩm" aria-label="Tìm sản phẩm" />
          <Button type="submit" disabled={!search.trim()} aria-disabled={!search.trim()}>Tìm kiếm</Button>
        </form>
        <div className="nav-actions">
          {!admin && <Button className="btn btn-outline" onClick={() => setModal('compare')}><GitCompareArrows size={17} /> So sánh <Badge>{compareIds.length}</Badge></Button>}
          {!admin && <Button className="btn btn-soft" onClick={() => user ? setModal('cart') : setModal('auth')}><ShoppingCart size={17} /> Giỏ hàng <Badge>{cart.totalItems || 0}</Badge></Button>}
          <div className="account-menu">
            <Button className="account-menu-trigger" aria-label="Mở menu tài khoản" aria-expanded={modal === 'account'} aria-haspopup="menu" onClick={() => setModal(modal === 'account' ? '' : 'account')}><UserRound size={20} /></Button>
            {modal === 'account' && <div className="account-dropdown" role="menu">
              <div className="account-menu-identity"><strong>{user ? (admin ? 'Quản trị viên' : user.fullName) : 'Chào mừng bạn'}</strong><small>{user?.email || 'Đăng nhập để quản lý tài khoản và đơn hàng'}</small></div>
              {user && !admin && <><button role="menuitem" onClick={() => setModal('profile')}>Thông tin tài khoản</button><button role="menuitem" onClick={() => setModal('orders')}>Đơn mua</button></>}
              {admin && <Link role="menuitem" to="/admin" onClick={() => setModal('')}>Trang quản trị</Link>}
              {!user && <button role="menuitem" onClick={() => setModal('auth')}>Đăng nhập / Đăng ký</button>}
              {user && <button role="menuitem" className="account-logout-item" onClick={() => { logout(); setModal(''); notifyLogout() }}>Đăng xuất</button>}
            </div>}
          </div>
        </div>
      </div>
    </header>
    <main><Outlet context={ui} /></main>
    <footer className="store-footer"><span>PTIT HOME</span><small>Đồ gia dụng chọn lọc · Mua sắm an tâm</small><a href="/swagger" target="_blank" rel="noreferrer">Hỗ trợ</a></footer>
    <ShopDialogs {...ui} />
    <ToastStack />
  </div>
}

function notifyLogout() {
  window.dispatchEvent(new CustomEvent('ptit:toast', { detail: { message: 'Đã đăng xuất.', type: 'info' } }))
}

function AppRoutes() {
  const { user } = useShop()
  return <Routes>
    <Route element={<StoreLayout />}>
      <Route index element={<HomePage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="search.html" element={<SearchPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
    <Route path="admin/login" element={user?.role === 'Admin' ? <Navigate to="/admin" replace /> : user?.role === 'Customer' ? <Navigate to="/" replace /> : <><AdminPage /><ToastStack /></>} />
    <Route path="admin" element={user?.role === 'Customer' ? <Navigate to="/" replace /> : !user ? <Navigate to="/admin/login" replace /> : <><AdminPage /><ToastStack /></>} />
    <Route path="admin.html" element={user?.role === 'Customer' ? <Navigate to="/" replace /> : !user ? <Navigate to="/admin/login" replace /> : <><AdminPage /><ToastStack /></>} />
  </Routes>
}

export default function App() {
  return <ShopProvider><BrowserRouter><AppRoutes /></BrowserRouter></ShopProvider>
}
