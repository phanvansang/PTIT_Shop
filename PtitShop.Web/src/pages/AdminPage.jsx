import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, Boxes, ChevronLeft, ChevronRight, ClipboardList, LayoutDashboard, LogOut, Package, Plus, RefreshCw, ShieldCheck, Tags, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { money } from '@/lib/api'
import { useShop } from '@/context/ShopContext'

const NAV = [
  ['dashboard', 'Tổng quan', LayoutDashboard], ['products', 'Sản phẩm', Package], ['categories', 'Danh mục', Boxes],
  ['brands', 'Thương hiệu', Tags], ['orders', 'Đơn hàng', ClipboardList], ['users', 'Tài khoản', Users]
]
const EMPTY_PRODUCT = { name: '', sku: '', categoryId: '', brandId: '', price: '', originalPrice: '', stockQuantity: 50, score: '', imageUrl: '', description: '', isActive: true, isFeatured: false, specs: [] }
const DEFAULT_ADMIN_USERNAME = 'admin'
const DEFAULT_ADMIN_PASSWORD = 'Admin@123'

function AdminLogin({ onLogin }) {
  const [usernameOrEmail, setUsernameOrEmail] = useState(DEFAULT_ADMIN_USERNAME)
  const [password, setPassword] = useState(DEFAULT_ADMIN_PASSWORD)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) { event.preventDefault(); setError(''); setBusy(true); try { await onLogin(usernameOrEmail, password) } catch (err) { setError(err.message) } finally { setBusy(false) } }
  return <div className="admin-login-gate"><section className="card admin-login-card"><div className="admin-login-brand"><span className="brand-mark">P</span><span>PTIT <b>HOME</b></span></div><p className="admin-eyebrow">KHU VỰC QUẢN TRỊ</p><h1 className="admin-login-title">Đăng nhập quản trị</h1><p className="admin-login-description">Đăng nhập bằng tài khoản Admin để quản lý sản phẩm, danh mục, đơn hàng.</p><form className="shop-form" onSubmit={submit}><label>Tài khoản Admin<Input value={usernameOrEmail} onChange={e => setUsernameOrEmail(e.target.value)} autoComplete="username" required /></label><label>Mật khẩu<Input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>{error && <p className="form-error" role="alert">{error}</p>}<Button type="submit" disabled={busy} className="btn btn-primary admin-full-button">{busy ? 'Đang đăng nhập…' : 'Đăng nhập Quản trị'}</Button></form><Link className="back-store-link" to="/">← Quay về trang bán hàng</Link></section></div>
}

function AdminDialog({ open, onClose, title, children, small = false }) {
  return <Dialog open={open} onOpenChange={value => !value && onClose()}><DialogContent className={`admin-dialog ${small ? 'admin-dialog-small' : ''}`}><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>{children}</DialogContent></Dialog>
}

export function AdminPage() {
  const { user, acceptSession, logout, request, notify } = useShop()
  const navigate = useNavigate()
  const [section, setSection] = useState('dashboard')
  const [stats, setStats] = useState(null)
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [users, setUsers] = useState([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [count, setCount] = useState(0)
  const [search, setSearch] = useState('')
  const [searchDraft, setSearchDraft] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [dialog, setDialog] = useState('')
  const [editId, setEditId] = useState(null)
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT)
  const [categoryForm, setCategoryForm] = useState({ id: '', name: '', icon: '', description: '' })
  const [brandForm, setBrandForm] = useState({ id: '', name: '', description: '' })
  const [busy, setBusy] = useState(false)
  const admin = user?.role === 'Admin'

  const loadMeta = useCallback(async () => {
    const [cats, makers] = await Promise.all([request('/api/categories?includeInactive=true'), request('/api/brands?includeInactive=true')])
    setCategories(cats); setBrands(makers)
  }, [request])
  const loadDashboard = useCallback(async () => { try { setStats(await request('/api/admin/stats')) } catch (err) { notify(err.message, 'error') } }, [request, notify])
  const loadProducts = useCallback(async (nextPage = 1) => {
    const params = new URLSearchParams({ page: String(nextPage), pageSize: '15', includeInactive: 'true', sortBy: 'newest' })
    if (search.trim()) params.set('search', search.trim())
    if (categoryFilter) params.set('categoryId', categoryFilter)
    try { const result = await request(`/api/products?${params}`); setProducts(result.items || []); setPage(result.page || nextPage); setPages(Math.max(1, result.totalPages || 1)); setCount(result.totalCount || 0) } catch (err) { notify(err.message, 'error') }
  }, [request, search, categoryFilter, notify])
  const loadOrders = useCallback(async () => { try { setOrders(await request('/api/orders')) } catch (err) { notify(err.message, 'error') } }, [request, notify])
  const loadUsers = useCallback(async () => { try { setUsers(await request('/api/admin/users')) } catch (err) { notify(err.message, 'error') } }, [request, notify])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (admin) { loadMeta().catch(err => notify(err.message, 'error')); loadDashboard() }
  }, [admin, loadMeta, loadDashboard, notify])
  useEffect(() => {
    if (!admin) return
    // oxlint-disable-next-line react/set-state-in-effect
    if (section === 'products') loadProducts(1)
    if (section === 'categories' || section === 'brands') loadMeta().catch(err => notify(err.message, 'error'))
    if (section === 'orders') loadOrders()
    if (section === 'users') loadUsers()
  }, [admin, section, loadProducts, loadMeta, loadOrders, loadUsers, notify])

  async function signIn(usernameOrEmail, password) {
    const result = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ usernameOrEmail, password }) })
    if (result.user.role !== 'Admin') throw new Error('Tài khoản này không có quyền Admin.')
    acceptSession(result); navigate('/admin', { replace: true }); notify('Đăng nhập quản trị thành công.')
  }
  function signOut() { logout(); navigate('/admin/login', { replace: true }) }
  function openNewProduct() { setEditId(null); setProductForm({ ...EMPTY_PRODUCT, specs: [] }); setDialog('product') }
  async function openEditProduct(id) {
    try {
      const product = await request(`/api/products/${id}`)
      setEditId(id); setProductForm({ ...EMPTY_PRODUCT, ...product, categoryId: String(product.categoryId), brandId: product.brandId ? String(product.brandId) : '', specs: product.specs || [] }); setDialog('product')
    } catch (err) { notify(err.message, 'error') }
  }
  function updateProduct(field, value) { setProductForm(current => ({ ...current, [field]: value })) }
  function updateSpec(index, field, value) { setProductForm(current => ({ ...current, specs: current.specs.map((spec, i) => i === index ? { ...spec, [field]: value } : spec) })) }
  async function saveProduct(event) {
    event.preventDefault(); setBusy(true)
    const payload = {
      ...productForm,
      categoryId: Number(productForm.categoryId),
      brandId: productForm.brandId ? Number(productForm.brandId) : null,
      price: Number(productForm.price),
      originalPrice: productForm.originalPrice ? Number(productForm.originalPrice) : null,
      stockQuantity: Number(productForm.stockQuantity),
      score: productForm.score ? Number(productForm.score) : null,
      specs: productForm.specs
        .filter(spec => spec.fieldName?.trim() && spec.value?.trim())
        .map(({ sectionName, fieldName, value, unit }) => ({ sectionName, fieldName, value, unit }))
    }
    try { await request(editId ? `/api/products/${editId}` : '/api/products', { method: editId ? 'PUT' : 'POST', body: JSON.stringify(payload) }); notify(editId ? 'Cập nhật sản phẩm thành công!' : 'Tạo sản phẩm mới thành công!'); setDialog(''); await loadProducts(page) } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }
  async function deleteProduct(id) { if (!window.confirm('Bạn có chắc muốn xóa sản phẩm này?')) return; try { const result = await request(`/api/products/${id}`, { method: 'DELETE' }); notify(result.message || 'Đã xóa sản phẩm.'); loadProducts(page) } catch (err) { notify(err.message, 'error') } }
  async function updateStock(id, stockQuantity) {
    const nextStock = Math.max(0, Number(stockQuantity) || 0)
    try {
      await request(`/api/products/${id}/stock`, { method: 'PATCH', body: JSON.stringify({ stockQuantity: nextStock }) })
      setProducts(current => current.map(item => item.id === id ? { ...item, stockQuantity: nextStock } : item))
      notify('Đã cập nhật tồn kho!')
    } catch (err) { notify(err.message, 'error') }
  }
  async function syncProducts() { try { notify('Đang đồng bộ dữ liệu sản phẩm…', 'info'); const result = await request('/api/products/import-json', { method: 'POST' }); notify(result.message); await loadMeta(); loadProducts(1) } catch (err) { notify(err.message, 'error') } }
  async function saveCategory(event) {
    event.preventDefault(); setBusy(true)
    try { await request(categoryForm.id ? `/api/categories/${categoryForm.id}` : '/api/categories', { method: categoryForm.id ? 'PUT' : 'POST', body: JSON.stringify({ name: categoryForm.name, icon: categoryForm.icon, description: categoryForm.description, isActive: true }) }); setDialog(''); notify('Đã lưu danh mục!'); await loadMeta() } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }
  async function deleteCategory(id) { if (!window.confirm('Xóa danh mục này?')) return; try { await request(`/api/categories/${id}`, { method: 'DELETE' }); notify('Đã xóa danh mục!'); loadMeta() } catch (err) { notify(err.message, 'error') } }
  async function saveBrand(event) {
    event.preventDefault(); setBusy(true)
    try {
      await request(brandForm.id ? `/api/brands/${brandForm.id}` : '/api/brands', { method: brandForm.id ? 'PUT' : 'POST', body: JSON.stringify({ name: brandForm.name, description: brandForm.description, isActive: true }) })
      setDialog(''); setBrandForm({ id: '', name: '', description: '' }); notify('Đã lưu thương hiệu!'); await loadMeta()
    } catch (err) { notify(err.message, 'error') } finally { setBusy(false) }
  }
  async function deleteBrand(id) { if (!window.confirm('Xóa thương hiệu này?')) return; try { await request(`/api/brands/${id}`, { method: 'DELETE' }); notify('Đã xóa thương hiệu!'); loadMeta() } catch (err) { notify(err.message, 'error') } }
  async function updateOrder(id, status) { try { await request(`/api/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); notify('Cập nhật trạng thái đơn hàng thành công!'); loadOrders() } catch (err) { notify(err.message, 'error') } }
  async function updateUser(id, role, isActive) { try { await request(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role, isActive }) }); notify('Đã cập nhật quyền người dùng!'); loadUsers() } catch (err) { notify(err.message, 'error') } }

  if (!admin) return <AdminLogin onLogin={signIn} />
  const title = NAV.find(([id]) => id === section)?.[1]
  return <div className="admin-layout">
    <aside className="admin-sidebar"><div className="logo admin-brand"><span className="brand-mark">P</span><span>PTIT <b>HOME</b><small>QUẢN TRỊ HỆ THỐNG</small></span></div><p className="admin-nav-caption">QUẢN LÝ CỬA HÀNG</p>{NAV.map(([id, label, Icon], index) => <button className={`admin-nav-btn ${section === id ? 'active' : ''}`} key={id} onClick={() => setSection(id)}><span className="admin-nav-icon">0{index + 1}</span><Icon size={17} />{label}</button>)}<div className="admin-sidebar-footer"><Button className="btn btn-danger btn-sm admin-logout" onClick={signOut}><LogOut size={16} /> Đăng xuất</Button></div></aside>
    <main className="admin-main"><div className="admin-page-heading"><div><p className="admin-eyebrow">PTIT HOME · QUẢN TRỊ</p><h1>{title}</h1></div><span className="admin-user"><ShieldCheck size={17} /> {user.fullName}</span></div>
      {section === 'dashboard' && <Dashboard stats={stats} />}
      {section === 'products' && <section><div className="admin-toolbar"><div className="admin-toolbar-filters"><Input placeholder="Tìm theo tên, SKU…" value={searchDraft} onChange={e => setSearchDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && setSearch(searchDraft)} /><select className="form-control" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">Tất cả danh mục</option>{categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select><Button variant="outline" onClick={() => setSearch(searchDraft)}>Tìm kiếm</Button></div><div className="admin-toolbar-actions"><Button variant="outline" onClick={syncProducts}><RefreshCw size={16} /> Đồng bộ JSON</Button><Button onClick={openNewProduct}><Plus size={16} /> Thêm sản phẩm</Button></div></div><div className="card admin-table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>ID</th><th>Sản phẩm</th><th>Danh mục / Hãng</th><th>Giá bán</th><th>Tồn kho</th><th>Điểm / Hạng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{products.map(product => <tr key={product.id}><td>#{product.id}</td><td><strong>{product.name}</strong><small className="table-subtext">{product.sku}</small></td><td>{product.categoryName}<small className="table-subtext">{product.brandName || '—'}</small></td><td className="table-price">{money(product.price)}</td><td><Input className="stock-input" type="number" min="0" defaultValue={product.stockQuantity} onBlur={e => Number(e.target.value) !== product.stockQuantity && updateStock(product.id, e.target.value)} /></td><td>{product.score ? `${Number(product.score).toFixed(1)}đ` : '—'} {product.rank ? `(#${product.rank})` : ''}</td><td><span className={`status-pill ${product.isActive ? 'status-Delivered' : 'status-Cancelled'}`}>{product.isActive ? 'Đang bán' : 'Ẩn'}</span></td><td className="table-actions"><Button variant="outline" size="sm" onClick={() => openEditProduct(product.id)}>Sửa</Button><Button variant="destructive" size="sm" onClick={() => deleteProduct(product.id)}><Trash2 size={14} /></Button></td></tr>)}</tbody></table></div><div className="pagination"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => loadProducts(page - 1)}><ChevronLeft size={15} /> Trước</Button><span>Trang {page} / {pages} ({count} SP)</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => loadProducts(page + 1)}>Sau <ChevronRight size={15} /></Button></div></div></section>}
      {section === 'categories' && <section><div className="admin-toolbar"><p>Quản lý danh mục sản phẩm và trạng thái hiển thị.</p><Button onClick={() => { setCategoryForm({ id: '', name: '', icon: '', description: '' }); setDialog('category') }}><Plus size={16} /> Thêm danh mục</Button></div><div className="card admin-table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>ID</th><th>Icon</th><th>Tên danh mục</th><th>Slug</th><th>Số SP</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{categories.map(cat => <tr key={cat.id}><td>#{cat.id}</td><td>{cat.icon || '🏠'}</td><td><strong>{cat.name}</strong></td><td><code>{cat.slug}</code></td><td>{cat.productCount}</td><td>{cat.isActive ? 'Hiển thị' : 'Ẩn'}</td><td className="table-actions"><Button variant="outline" size="sm" onClick={() => { setCategoryForm({ id: cat.id, name: cat.name, icon: cat.icon || '', description: cat.description || '' }); setDialog('category') }}>Sửa</Button><Button variant="destructive" size="sm" onClick={() => deleteCategory(cat.id)}><Trash2 size={14} /></Button></td></tr>)}</tbody></table></div></div></section>}
      {section === 'brands' && <section><div className="admin-toolbar"><p>Quản lý thương hiệu sản phẩm.</p><Button onClick={() => { setBrandForm({ id: '', name: '', description: '' }); setDialog('brand') }}><Plus size={16} /> Thêm thương hiệu</Button></div><div className="card admin-table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>ID</th><th>Thương hiệu</th><th>Slug</th><th>Số SP</th><th>Thao tác</th></tr></thead><tbody>{brands.map(brand => <tr key={brand.id}><td>#{brand.id}</td><td><strong>{brand.name}</strong></td><td><code>{brand.slug}</code></td><td>{brand.productCount}</td><td className="table-actions"><Button variant="outline" size="sm" onClick={() => { setBrandForm({ id: brand.id, name: brand.name, description: brand.description || '' }); setDialog('brand') }}>Sửa</Button><Button variant="destructive" size="sm" onClick={() => deleteBrand(brand.id)}><Trash2 size={14} /> Xóa</Button></td></tr>)}</tbody></table></div></div></section>}
      {section === 'orders' && <section className="card admin-table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead><tbody>{orders.map(order => <tr key={order.id}><td><strong>{order.orderCode}</strong><small className="table-subtext">{new Date(order.createdAt).toLocaleString('vi-VN')}</small></td><td>{order.customerName}<small className="table-subtext">{order.customerPhone} · {order.shippingAddress}</small></td><td>{order.items?.map(item => <div key={item.id}>{item.productName} × {item.quantity}</div>)}</td><td className="table-price">{money(order.totalAmount)}</td><td><span className={`status-pill status-${order.status}`}>{order.status}</span></td><td><select className="form-control order-status-select" value={order.status} onChange={e => updateOrder(order.id, e.target.value)}>{['Pending','Confirmed','Shipping','Delivered','Cancelled'].map(status => <option key={status} value={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div></section>}
      {section === 'users' && <section className="card admin-table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>ID</th><th>Tài khoản</th><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{users.map(account => <tr key={account.id}><td>#{account.id}</td><td><strong>{account.username}</strong></td><td>{account.fullName}</td><td>{account.email}</td><td>{account.role}</td><td>{account.isActive ? 'Hoạt động' : 'Đã khóa'}</td><td className="table-actions"><Button size="sm" variant="outline" disabled={account.id === user.id} onClick={() => updateUser(account.id, account.role === 'Admin' ? 'Customer' : 'Admin', account.isActive)}>Đổi sang {account.role === 'Admin' ? 'Customer' : 'Admin'}</Button><Button size="sm" variant={account.isActive ? 'destructive' : 'outline'} disabled={account.id === user.id} onClick={() => updateUser(account.id, account.role, !account.isActive)}>{account.isActive ? 'Khóa' : 'Mở khóa'}</Button></td></tr>)}</tbody></table></div></section>}
    </main>

    <AdminDialog open={dialog === 'product'} onClose={() => setDialog('')} title={editId ? `Chỉnh sửa sản phẩm #${editId}` : 'Thêm sản phẩm mới'}>
      <form className="shop-form admin-product-form" onSubmit={saveProduct}><div className="form-grid"><label>Tên sản phẩm<Input value={productForm.name} onChange={e => updateProduct('name', e.target.value)} required /></label><label>SKU (để trống tự sinh)<Input value={productForm.sku || ''} onChange={e => updateProduct('sku', e.target.value)} disabled={Boolean(editId)} /></label><label>Danh mục<select className="form-control" value={productForm.categoryId} onChange={e => updateProduct('categoryId', e.target.value)} required><option value="">Chọn danh mục</option>{categories.map(cat => <option value={cat.id} key={cat.id}>{cat.name}</option>)}</select></label><label>Thương hiệu<select className="form-control" value={productForm.brandId} onChange={e => updateProduct('brandId', e.target.value)}><option value="">Không chọn</option>{brands.map(brand => <option value={brand.id} key={brand.id}>{brand.name}</option>)}</select></label><label>Giá bán<Input type="number" min="0" value={productForm.price} onChange={e => updateProduct('price', e.target.value)} required /></label><label>Giá gốc<Input type="number" min="0" value={productForm.originalPrice || ''} onChange={e => updateProduct('originalPrice', e.target.value)} /></label><label>Tồn kho<Input type="number" min="0" value={productForm.stockQuantity} onChange={e => updateProduct('stockQuantity', e.target.value)} /></label><label>Điểm kỹ thuật<Input type="number" step="0.1" min="0" max="100" value={productForm.score || ''} onChange={e => updateProduct('score', e.target.value)} /></label><label>URL hình ảnh<Input value={productForm.imageUrl || ''} onChange={e => updateProduct('imageUrl', e.target.value)} placeholder="https://…" /></label><label>Trạng thái<select className="form-control" value={String(productForm.isActive)} onChange={e => updateProduct('isActive', e.target.value === 'true')}><option value="true">Đang bán</option><option value="false">Ngừng bán</option></select></label><label>Nổi bật<select className="form-control" value={String(productForm.isFeatured)} onChange={e => updateProduct('isFeatured', e.target.value === 'true')}><option value="false">Bình thường</option><option value="true">Sản phẩm nổi bật</option></select></label></div><label>Mô tả sản phẩm<textarea className="form-control" rows="3" value={productForm.description || ''} onChange={e => updateProduct('description', e.target.value)} /></label><div className="admin-spec-editor"><div className="admin-toolbar"><strong>Thông số kỹ thuật</strong><Button type="button" size="sm" variant="outline" onClick={() => updateProduct('specs', [...productForm.specs, { _key: `new-${Date.now()}-${Math.random()}`, sectionName: 'Thông số kỹ thuật', fieldName: '', value: '' }])}><Plus size={15} /> Thêm thông số</Button></div>{productForm.specs.map((spec, index) => <div className="admin-spec-row" key={spec._key ?? spec.id ?? index}><Input placeholder="Nhóm thông số" value={spec.sectionName || ''} onChange={e => updateSpec(index, 'sectionName', e.target.value)} /><Input placeholder="Tên thông số" value={spec.fieldName || ''} onChange={e => updateSpec(index, 'fieldName', e.target.value)} /><Input placeholder="Giá trị" value={spec.value || ''} onChange={e => updateSpec(index, 'value', e.target.value)} /><Button type="button" variant="destructive" size="icon-sm" aria-label="Xóa thông số" onClick={() => updateProduct('specs', productForm.specs.filter((_, i) => i !== index))}><Trash2 size={14} /></Button></div>)}</div><Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu sản phẩm'}</Button></form>
    </AdminDialog>
    <AdminDialog open={dialog === 'category'} onClose={() => setDialog('')} title={categoryForm.id ? 'Sửa danh mục' : 'Thêm danh mục'} small><form className="shop-form" onSubmit={saveCategory}><label>Tên danh mục<Input value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} required /></label><label>Icon<Input value={categoryForm.icon} onChange={e => setCategoryForm({ ...categoryForm, icon: e.target.value })} /></label><label>Mô tả<textarea className="form-control" rows="3" value={categoryForm.description} onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })} /></label><Button type="submit" disabled={busy}>Lưu danh mục</Button></form></AdminDialog>
    <AdminDialog open={dialog === 'brand'} onClose={() => setDialog('')} title={brandForm.id ? 'Sửa thương hiệu' : 'Thêm thương hiệu'} small><form className="shop-form" onSubmit={saveBrand}><label>Tên thương hiệu<Input value={brandForm.name} onChange={e => setBrandForm({ ...brandForm, name: e.target.value })} required /></label><label>Mô tả<textarea className="form-control" rows="3" value={brandForm.description} onChange={e => setBrandForm({ ...brandForm, description: e.target.value })} /></label><Button type="submit" disabled={busy}>Lưu thương hiệu</Button></form></AdminDialog>
  </div>
}

function Dashboard({ stats }) {
  if (!stats) return <div className="loading-state">Đang tải số liệu…</div>
  return <section>
    <div className="stat-cards">
      <Stat icon={Package} title="Tổng sản phẩm" value={Number(stats.totalProducts).toLocaleString('vi-VN')} />
      <Stat icon={Tags} title="Danh mục / Thương hiệu" value={`${stats.totalCategories} / ${stats.totalBrands}`} />
      <Stat icon={ClipboardList} title="Đơn hàng (chờ duyệt)" value={`${stats.totalOrders} (${stats.pendingOrders})`} />
      <Stat icon={Activity} title="Doanh thu ước tính" value={money(stats.totalRevenue)} />
      <Stat icon={Users} title="Tài khoản người dùng" value={stats.totalUsers} />
    </div>
    <div className="admin-dashboard-panels">
      <div className="card">
        <h3>Top danh mục nhiều sản phẩm</h3>
        <table className="data-table dashboard-table dashboard-category-table">
          <thead><tr><th>Danh mục</th><th>Số sản phẩm</th></tr></thead>
          <tbody>{stats.categoryBreakdown?.map(cat => <tr key={cat.name}><td>{cat.icon || '🏠'} {cat.name}</td><td data-label="Số sản phẩm"><b>{cat.productCount}</b></td></tr>)}</tbody>
        </table>
      </div>
      <div className="card">
        <h3>Sản phẩm bán chạy nhất</h3>
        <table className="data-table dashboard-table dashboard-selling-table">
          <thead><tr><th>Sản phẩm</th><th>Giá</th><th>Đã bán</th></tr></thead>
          <tbody>{stats.topSelling?.map(item => <tr key={item.id}><td>{item.name}</td><td data-label="Giá">{money(item.price)}</td><td data-label="Đã bán">{Number(item.soldUnits).toLocaleString('vi-VN')}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>
}

function Stat({ icon: Icon, title, value }) { return <article className="stat-card"><div className="stat-icon"><Icon size={18} /></div><div className="title">{title}</div><div className="value">{value}</div></article> }
