import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ArrowRight, BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, Scale, ShoppingBag, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/ProductCard'
import { money } from '@/lib/api'
import { useShop } from '@/context/ShopContext'

const SORTS = [['rank', 'Xếp hạng cao nhất'], ['score', 'Điểm kỹ thuật cao nhất'], ['pp', 'Hiệu năng / Giá (P/P) tốt nhất'], ['sold', 'Bán chạy nhất'], ['price_asc', 'Giá: Thấp đến cao'], ['price_desc', 'Giá: Cao đến thấp'], ['newest', 'Mới nhất']]

export function HomePage() {
  const { request, notify } = useShop()
  const { openProduct } = useOutletContext()
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [products, setProducts] = useState([])
  const [ranked, setRanked] = useState([])
  const [deals, setDeals] = useState([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [filters, setFilters] = useState({ categoryId: '', brandId: '', retailer: '', minPrice: '', maxPrice: '', sortBy: 'rank', featuredOnly: false })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retailerDraft, setRetailerDraft] = useState('')
  const [priceDraft, setPriceDraft] = useState({ minPrice: '', maxPrice: '' })

  useEffect(() => {
    Promise.all([request('/api/categories'), request('/api/brands'), request('/api/products/top-ranked?limit=4'), request('/api/products?page=1&pageSize=100&sortBy=sold')])
      .then(([cats, brandsList, top, all]) => {
        setCategories(cats); setBrands(brandsList); setRanked(top)
        setDeals((all.items || []).filter(item => item.originalPrice > item.price && item.price > 0).sort((a, b) => ((b.originalPrice-b.price)/b.originalPrice)-((a.originalPrice-a.price)/a.originalPrice)).slice(0, 4))
      }).catch(err => notify(`Không thể tải dữ liệu: ${err.message}`, 'error'))
  }, [request, notify])

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: '20', sortBy: filters.sortBy })
    for (const [key, value] of Object.entries(filters)) if (value && key !== 'sortBy' && key !== 'featuredOnly') params.set(key, value)
    if (filters.featuredOnly) params.set('featuredOnly', 'true')
    return params.toString()
  }, [page, filters])
  useEffect(() => {
    let live = true; setLoading(true); setError('')
    request(`/api/products?${query}`).then(result => { if (live) { setProducts(result.items || []); setTotal(result.totalCount || 0); setPages(Math.max(1, result.totalPages || 1)) } }).catch(err => { if (live) setError(err.message) }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [query, request])

  function setFilter(key, value) { setPage(1); setFilters(current => ({ ...current, [key]: value })) }
  function clearFilters() { setFilters({ categoryId: '', brandId: '', retailer: '', minPrice: '', maxPrice: '', sortBy: 'rank', featuredOnly: false }); setPage(1); setRetailerDraft(''); setPriceDraft({ minPrice: '', maxPrice: '' }) }
  const categoryCount = categories.length
  const brandCount = brands.length

  return <>
    <section className="hero"><div className="hero-inner"><div className="hero-copy"><span className="hero-eyebrow"><BadgeCheck size={15} /> MUA SẮM CÓ CƠ SỞ</span><h1>Chọn đồ gia dụng<br /><em>đúng nhu cầu</em></h1><p>Thông tin sản phẩm minh bạch, dễ so sánh, phù hợp cho mọi góc nhà.</p><Button className="btn btn-primary" onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}>Khám phá sản phẩm <ArrowRight size={17} /></Button></div><div className="showcase"><div className="showcase-main"><div className="showcase-caption">Lựa chọn cho<br />mọi góc nhà</div><div className="showcase-symbol" aria-hidden="true"><svg viewBox="0 0 180 180"><path d="M24 79 90 26l66 53v71a7 7 0 0 1-7 7H31a7 7 0 0 1-7-7V79Z"/><path d="M71 157V99h38v58M48 84h12M120 84h12"/><circle cx="130" cy="49" r="18"/></svg></div></div><div className="showcase-stats"><div className="hero-stat-card"><div className="num">{total.toLocaleString('vi-VN')}</div><div className="lbl">Sản phẩm</div></div><div className="hero-stat-card"><div className="num">{categoryCount || '—'}</div><div className="lbl">Danh mục</div></div><div className="hero-stat-card"><div className="num">{brandCount || '—'}</div><div className="lbl">Thương hiệu</div></div></div></div></div></section>
    <div className="container" id="catalog">
      {deals.length > 0 && <section className="deal-section"><div className="section-heading deal-heading"><div><span className="section-kicker">GIÁ ĐANG TỐT HƠN GIÁ NIÊM YẾT</span><h2>Ưu đãi theo giá sản phẩm</h2></div><button className="deal-link" onClick={() => document.getElementById('productGrid')?.scrollIntoView({ behavior: 'smooth' })}>Xem tất cả <ArrowRight size={16} /></button></div><div className="deal-grid">{deals.map(product => <article className="deal-card" key={product.id}><button className="deal-image" onClick={() => openProduct(product.id)}>{product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" /> : <span>Hình ảnh đang cập nhật</span>}<span className="discount-badge">-{Math.round((product.originalPrice-product.price)/product.originalPrice*100)}%</span></button><div className="deal-card-body"><span className="deal-brand">{product.brandName || product.categoryName}</span><button className="deal-title" onClick={() => openProduct(product.id)}>{product.name}</button><div className="deal-prices"><b>{money(product.price)}</b><del>{money(product.originalPrice)}</del></div><Button size="sm" onClick={() => openProduct(product.id)}>Xem ưu đãi</Button></div></article>)}</div></section>}
      {ranked.length > 0 && <section className="top-ranked-section"><div className="section-heading"><div><span className="section-kicker">GỢI Ý TỪ BẢNG XẾP HẠNG</span><h2>Sản phẩm nổi bật</h2></div><a className="deal-link" href="#productGrid">Khám phá danh sách <ArrowRight size={16} /></a></div><div className="top-ranked-grid">{ranked.map((item, index) => <article className="top-ranked-card" key={item.id}><button className="top-ranked-image" onClick={() => openProduct(item.id)}>{item.imageUrl ? <img src={item.imageUrl} alt={item.name} loading="lazy" /> : <span>Chưa có ảnh</span>}<span className="top-ranked-number">0{index + 1}</span></button><div className="top-ranked-info"><span>{item.categoryName} · {item.brandName || 'Đồ gia dụng'}</span><button onClick={() => openProduct(item.id)}>{item.name}</button><b>{money(item.price)}</b><small>{item.score != null ? `Điểm kỹ thuật ${Number(item.score).toFixed(1)}` : 'Xếp hạng sản phẩm'}</small></div></article>)}</div></section>}
      <section className="shop-benefits"><div><span className="benefit-icon"><CheckCircle2 size={19} /></span><span><b>Thông tin minh bạch</b><small>Giá và thông số rõ ràng</small></span></div><div><span className="benefit-icon"><Scale size={19} /></span><span><b>So sánh dễ dàng</b><small>Chọn thiết bị phù hợp</small></span></div><div><span className="benefit-icon"><ShoppingBag size={19} /></span><span><b>Đặt hàng trực tuyến</b><small>Theo dõi đơn trong tài khoản</small></span></div></section>
      <div className="section-heading category-heading"><div><span className="section-kicker">TÌM NHANH THEO NHU CẦU</span><h2>Mua sắm theo danh mục</h2></div><p>Chọn nhóm sản phẩm để bắt đầu khám phá.</p></div>
      <div className="category-strip"><button className={`cat-pill ${!filters.categoryId ? 'active' : ''}`} onClick={() => setFilter('categoryId', '')}><span className="cat-mark" />Tất cả</button>{categories.map(category => <button key={category.id} className={`cat-pill ${String(filters.categoryId) === String(category.id) ? 'active' : ''}`} onClick={() => setFilter('categoryId', String(category.id))}><span className="cat-mark" />{category.name} <span className="cnt">({category.productCount})</span></button>)}</div>
      <div className="section-heading catalog-heading"><div><span className="section-kicker">THÔNG TIN RÕ RÀNG, DỄ SO SÁNH</span><h2>Sản phẩm gia dụng</h2></div><p className="result-summary">Hiển thị {products.length} / {total.toLocaleString('vi-VN')} sản phẩm</p></div>
      <div className="filter-bar"><div className="filter-group"><select className="form-control" value={filters.brandId} onChange={e => setFilter('brandId', e.target.value)}><option value="">Tất cả thương hiệu</option>{brands.map(brand => <option value={brand.id} key={brand.id}>{brand.name} ({brand.productCount})</option>)}</select><input className="form-control" type="search" value={retailerDraft} onChange={e => setRetailerDraft(e.target.value)} placeholder="Nguồn / nhà bán" /><input className="form-control" type="number" min="0" value={priceDraft.minPrice} onChange={e => setPriceDraft({ ...priceDraft, minPrice: e.target.value })} placeholder="Giá từ (₫)" /><input className="form-control" type="number" min="0" value={priceDraft.maxPrice} onChange={e => setPriceDraft({ ...priceDraft, maxPrice: e.target.value })} placeholder="Giá đến (₫)" /><Button variant="outline" size="sm" onClick={() => { setPage(1); setFilters({ ...filters, retailer: retailerDraft.trim(), ...priceDraft }) }}><SlidersHorizontal size={15} /> Lọc giá</Button><Button variant="outline" size="sm" onClick={clearFilters}>Xóa lọc</Button></div><div className="filter-group"><label className="featured-filter"><input type="checkbox" checked={filters.featuredOnly} onChange={e => setFilter('featuredOnly', e.target.checked)} /> Sản phẩm nổi bật</label><select className="form-control" value={filters.sortBy} onChange={e => setFilter('sortBy', e.target.value)}>{SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
      {error && <p className="search-error">{error}</p>}{loading ? <div className="loading-state">Đang tải sản phẩm…</div> : products.length ? <div className="product-grid" id="productGrid">{products.map(product => <ProductCard key={product.id} product={product} openProduct={openProduct} />)}</div> : <div className="empty-state">Không tìm thấy sản phẩm phù hợp.</div>}
      {pages > 1 && <div className="pagination"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Trước</Button><span>Trang {page} / {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau <ChevronRight size={15} /></Button></div>}
    </div>
  </>
}
