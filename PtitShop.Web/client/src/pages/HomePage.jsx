import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { AirVent, ArrowRight, BadgePercent, Camera, CheckCircle2, ChevronLeft, ChevronRight, CookingPot, Fan, Home, Laptop, Lightbulb, LockKeyhole, Monitor, Refrigerator, ShieldCheck, ShoppingBag, SlidersHorizontal, Smartphone, Speaker, Sparkles, Tv, WashingMachine, Wind, Scale } from 'lucide-react'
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
  function chooseCategory(categoryId) { setFilter('categoryId', categoryId); window.setTimeout(() => document.getElementById('productGrid')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80) }
  function categoryIcon(name) {
    const value = name.toLocaleLowerCase('vi-VN')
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
    return Home
  }
  const featuredCategories = useMemo(() => [...categories].sort((a, b) => Number(b.productCount || 0) - Number(a.productCount || 0)).slice(0, 16), [categories])
  const promoTiles = [
    { icon: BadgePercent, title: 'Giá tốt mỗi ngày', detail: 'Ưu đãi theo sản phẩm', href: '#dealSection' },
    { icon: CookingPot, title: 'Góc bếp tiện nghi', detail: 'Thiết bị dễ chọn', href: '#productGrid', category: /bếp|nồi cơm/i },
    { icon: ShieldCheck, title: 'Mua sắm an tâm', detail: 'Thông tin rõ ràng', href: '#shopBenefits' },
    { icon: Sparkles, title: 'Gợi ý nổi bật', detail: 'Thiết bị đáng chú ý', href: '#topRankedSection' },
  ]
  const exploreProducts = () => document.getElementById('productGrid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return <>
    <div className="container" id="catalog">
      <section className="promo-showcase" aria-label="Ưu đãi PTIT Home">
        <div className="promo-shortcuts" aria-label="Khám phá chương trình">
          {promoTiles.map(({ icon: Icon, title, detail, href, category }) => <a className="promo-shortcut" href={href} key={title} onClick={event => { if (category) { const match = categories.find(item => category.test(item.name)); if (match) { event.preventDefault(); chooseCategory(String(match.id)) } } }}><span className="promo-shortcut-icon"><Icon size={22} strokeWidth={1.9} /></span><span><strong>{title}</strong><small>{detail}</small></span><ArrowRight className="promo-shortcut-arrow" size={16} aria-hidden="true" /></a>)}
        </div>
        <div className="promo-banner-grid">
          {[{ label: 'DEAL GIA DỤNG', title: 'Nhà tiện nghi, giá dễ chịu', copy: 'Khám phá các sản phẩm đang có mức giá tốt.', product: deals[0], theme: 'red' }, { label: 'GỢI Ý CHO GIAN BẾP', title: 'Chọn món hợp nhà', copy: 'Tìm thiết bị thiết thực cho căn bếp mỗi ngày.', product: deals.find(item => /nồi|bếp|máy xay/i.test(item.name)) || deals[1], theme: 'light' }].map((banner, index) => <article className={`promo-banner promo-banner-${banner.theme}`} key={banner.label}>
            <div className="promo-banner-copy"><span className="promo-banner-label">{banner.label}</span><h2>{banner.title}</h2><p>{banner.copy}</p><Button size="sm" variant={banner.theme === 'red' ? 'secondary' : 'default'} onClick={() => banner.product ? openProduct(banner.product.id) : exploreProducts()}>{banner.product ? 'Xem sản phẩm' : 'Khám phá sản phẩm'} <ArrowRight size={15} /></Button></div>
            <div className="promo-banner-art" aria-hidden="true">{banner.product?.imageUrl ? <img src={banner.product.imageUrl} alt="" loading="lazy" /> : <div className="promo-banner-fallback"><ShoppingBag size={76} strokeWidth={1.2} /></div>}<span className="promo-banner-orbit" /></div>
          </article>)}
        </div>
      </section>
      <section className="home-featured-categories" aria-labelledby="homeCategoryTitle"><div className="section-heading"><div><span className="section-kicker">KHÁM PHÁ NHANH</span><h2 id="homeCategoryTitle">Danh mục nổi bật</h2></div><button type="button" className="home-category-all" onClick={() => window.dispatchEvent(new CustomEvent('ptit:open-categories'))}>Xem tất cả <ArrowRight size={16} /></button></div><div className="home-category-grid">{featuredCategories.map(category => { const Icon = categoryIcon(category.name); return <button type="button" key={category.id} className={`home-category-item ${String(filters.categoryId) === String(category.id) ? 'active' : ''}`} onClick={() => chooseCategory(String(category.id))}><span className="home-category-icon"><Icon size={27} strokeWidth={1.8} /></span><strong>{category.name}</strong></button> })}</div></section>
      {deals.length > 0 && <section className="deal-section" id="dealSection"><div className="section-heading deal-heading"><div><span className="section-kicker">GIÁ ĐANG TỐT HƠN GIÁ NIÊM YẾT</span><h2>Ưu đãi theo giá sản phẩm</h2></div><button className="deal-link" onClick={() => document.getElementById('productGrid')?.scrollIntoView({ behavior: 'smooth' })}>Xem tất cả <ArrowRight size={16} /></button></div><div className="deal-grid">{deals.map(product => <article className="deal-card" key={product.id}><button className="deal-image" onClick={() => openProduct(product.id)}>{product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" /> : <span>Hình ảnh đang cập nhật</span>}<span className="discount-badge">-{Math.round((product.originalPrice-product.price)/product.originalPrice*100)}%</span></button><div className="deal-card-body"><span className="deal-brand">{product.brandName || product.categoryName}</span><button className="deal-title" onClick={() => openProduct(product.id)}>{product.name}</button><div className="deal-prices"><b>{money(product.price)}</b><del>{money(product.originalPrice)}</del></div><Button size="sm" onClick={() => openProduct(product.id)}>Xem ưu đãi</Button></div></article>)}</div></section>}
      {ranked.length > 0 && <section className="top-ranked-section" id="topRankedSection"><div className="section-heading"><div><span className="section-kicker">GỢI Ý TỪ BẢNG XẾP HẠNG</span><h2>Sản phẩm nổi bật</h2></div><a className="deal-link" href="#productGrid">Khám phá danh sách <ArrowRight size={16} /></a></div><div className="top-ranked-grid">{ranked.map((item, index) => <article className="top-ranked-card" key={item.id}><button className="top-ranked-image" onClick={() => openProduct(item.id)}>{item.imageUrl ? <img src={item.imageUrl} alt={item.name} loading="lazy" /> : <span>Chưa có ảnh</span>}<span className="top-ranked-number">0{index + 1}</span></button><div className="top-ranked-info"><span>{item.categoryName} · {item.brandName || 'Đồ gia dụng'}</span><button onClick={() => openProduct(item.id)}>{item.name}</button><b>{money(item.price)}</b><small>{item.score != null ? `Điểm kỹ thuật ${Number(item.score).toFixed(1)}` : 'Xếp hạng sản phẩm'}</small></div></article>)}</div></section>}
      <section className="shop-benefits" id="shopBenefits"><div><span className="benefit-icon"><CheckCircle2 size={19} /></span><span><b>Thông tin minh bạch</b><small>Giá và thông số rõ ràng</small></span></div><div><span className="benefit-icon"><Scale size={19} /></span><span><b>So sánh dễ dàng</b><small>Chọn thiết bị phù hợp</small></span></div><div><span className="benefit-icon"><ShoppingBag size={19} /></span><span><b>Đặt hàng trực tuyến</b><small>Theo dõi đơn trong tài khoản</small></span></div></section>
      <div className="section-heading catalog-heading"><div><span className="section-kicker">THÔNG TIN RÕ RÀNG, DỄ SO SÁNH</span><h2>Sản phẩm gia dụng</h2></div><p className="result-summary">Hiển thị {products.length} / {total.toLocaleString('vi-VN')} sản phẩm</p></div>
      <div className="filter-bar"><div className="filter-group"><select className="form-control" value={filters.brandId} onChange={e => setFilter('brandId', e.target.value)}><option value="">Tất cả thương hiệu</option>{brands.map(brand => <option value={brand.id} key={brand.id}>{brand.name} ({brand.productCount})</option>)}</select><input className="form-control" type="search" value={retailerDraft} onChange={e => setRetailerDraft(e.target.value)} placeholder="Nguồn / nhà bán" /><input className="form-control" type="number" min="0" value={priceDraft.minPrice} onChange={e => setPriceDraft({ ...priceDraft, minPrice: e.target.value })} placeholder="Giá từ (₫)" /><input className="form-control" type="number" min="0" value={priceDraft.maxPrice} onChange={e => setPriceDraft({ ...priceDraft, maxPrice: e.target.value })} placeholder="Giá đến (₫)" /><Button variant="outline" size="sm" onClick={() => { setPage(1); setFilters({ ...filters, retailer: retailerDraft.trim(), ...priceDraft }) }}><SlidersHorizontal size={15} /> Lọc giá</Button><Button variant="outline" size="sm" onClick={clearFilters}>Xóa lọc</Button></div><div className="filter-group"><label className="featured-filter"><input type="checkbox" checked={filters.featuredOnly} onChange={e => setFilter('featuredOnly', e.target.checked)} /> Sản phẩm nổi bật</label><select className="form-control" value={filters.sortBy} onChange={e => setFilter('sortBy', e.target.value)}>{SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
      {error && <p className="search-error">{error}</p>}{loading ? <div className="loading-state">Đang tải sản phẩm…</div> : products.length ? <div className="product-grid" id="productGrid">{products.map(product => <ProductCard key={product.id} product={product} openProduct={openProduct} />)}</div> : <div className="empty-state">Không tìm thấy sản phẩm phù hợp.</div>}
      {pages > 1 && <div className="pagination"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Trước</Button><span>Trang {page} / {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau <ChevronRight size={15} /></Button></div>}
    </div>
  </>
}
