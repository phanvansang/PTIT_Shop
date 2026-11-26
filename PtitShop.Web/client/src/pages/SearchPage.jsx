import { useEffect, useState } from 'react'
import { useSearchParams, useOutletContext } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ListFilter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/ProductCard'
import { useShop } from '@/context/ShopContext'

const PRICE_PRESETS = [
  ['all', 'Tất cả', '', ''], ['under1', 'Dưới 1 triệu', '', '999999'], ['1to3', '1 - 3 triệu', '1000000', '2999999'],
  ['3to5', '3 - 5 triệu', '3000000', '4999999'], ['5to10', '5 - 10 triệu', '5000000', '9999999'],
  ['10to20', '10 - 20 triệu', '10000000', '20000000'], ['over20', 'Trên 20 triệu', '20000001', '']
]

export function SearchPage() {
  const { request } = useShop()
  const { openProduct } = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [result, setResult] = useState({ items: [], totalCount: 0, page: 1, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [brandExpanded, setBrandExpanded] = useState(false)
  const [filtersExpanded, setFiltersExpanded] = useState(false)
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const filters = {
    categoryId: searchParams.get('categoryId') || '', brandId: searchParams.get('brandId') || '', retailer: searchParams.get('retailer') || '',
    minPrice: searchParams.get('minPrice') || '', maxPrice: searchParams.get('maxPrice') || '',
    sortBy: searchParams.get('sortBy') || 'rank', featuredOnly: searchParams.get('featuredOnly') === 'true', page: Math.max(1, Number(searchParams.get('page')) || 1)
  }
  useEffect(() => { setQuery(searchParams.get('q') || '') }, [searchParams])
  useEffect(() => { Promise.all([request('/api/categories'), request('/api/brands')]).then(([cats, makers]) => { setCategories(cats); setBrands(makers) }).catch(err => setError(err.message)) }, [request])

  const key = searchParams.toString()
  useEffect(() => {
    let live = true; setLoading(true); setError('')
    const p = new URLSearchParams(key)
    const term = p.get('q') || ''
    const sku = term.match(/^sku:\s*(.+)$/i)
    const params = new URLSearchParams({ page: String(Math.max(1, Number(p.get('page')) || 1)), pageSize: '20', sortBy: p.get('sortBy') || 'rank' })
    for (const field of ['categoryId', 'brandId', 'retailer', 'minPrice', 'maxPrice']) if (p.get(field)) params.set(field, p.get(field))
    if (p.get('featuredOnly') === 'true') params.set('featuredOnly', 'true')
    if (term && !sku) params.set('search', term)
    const url = sku ? `/api/products/by-sku/${encodeURIComponent(sku[1].trim())}` : `/api/products?${params}`
    request(url).then(data => { if (!live) return; setResult(sku ? { items: [data], totalCount: 1, page: 1, totalPages: 1 } : data) }).catch(err => { if (live) { setResult({ items: [], totalCount: 0, page: 1, totalPages: 1 }); setError(err.message) } }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [key, request])

  const update = (changes, replace = true) => {
    const next = new URLSearchParams(searchParams)
    for (const [name, value] of Object.entries(changes)) {
      if (value === '' || value === false || value == null) next.delete(name)
      else next.set(name, String(value))
    }
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next, { replace })
  }
  function submit(event) { event.preventDefault(); const next = new URLSearchParams(searchParams); if (query.trim()) next.set('q', query.trim()); else next.delete('q'); next.delete('page'); setSearchParams(next) }
  const activePreset = PRICE_PRESETS.find(([, , min, max]) => min === filters.minPrice && max === filters.maxPrice)?.[0] || ''
  const title = searchParams.get('q') ? `Kết quả tìm kiếm “${searchParams.get('q')}”` : 'Tất cả sản phẩm'
  const brandList = brandExpanded ? brands : brands.slice(0, 6)
  const pageCount = Math.max(1, result.totalPages || 1)
  const hasPriceFilter = Number(filters.minPrice) > 0 || (Number(filters.maxPrice) > 0 && Number(filters.maxPrice) < 500000000)
  const activeFilterCount = Number(Boolean(filters.categoryId)) + Number(Boolean(filters.brandId)) + Number(Boolean(filters.retailer)) + Number(hasPriceFilter) + Number(filters.featuredOnly)
  return <div className="search-results-main">
    <div className="search-page-heading"><div><span className="section-kicker">PTIT SHOP · TÌM KIẾM</span><h1>{title}</h1><p>{result.totalCount.toLocaleString('vi-VN')} sản phẩm phù hợp</p></div></div>
    <div className="search-layout">
      <aside className={`search-sidebar ${filtersExpanded ? 'is-expanded' : ''}`}><button type="button" className="search-sidebar-mobile-toggle" aria-expanded={filtersExpanded} onClick={() => setFiltersExpanded(value => !value)}><ListFilter size={18} /><span>Bộ lọc tìm kiếm</span>{activeFilterCount > 0 && <b>{activeFilterCount}</b>}<span className="search-filter-chevron">{filtersExpanded ? '−' : '+'}</span></button><h2><ListFilter size={18} /> Bộ lọc tìm kiếm</h2><button className="link-button clear-search-filters" onClick={() => setSearchParams(searchParams.get('q') ? new URLSearchParams({ q: searchParams.get('q') }) : new URLSearchParams())}>Xóa tất cả bộ lọc</button>
        <section className="filter-section"><h3>Danh mục</h3><select className="form-control" value={filters.categoryId} onChange={e => update({ categoryId: e.target.value })}><option value="">Tất cả danh mục</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name} ({item.productCount})</option>)}</select></section>
        <section className="filter-section"><h3>Hãng sản xuất</h3><div className="brand-filter-grid">{brandList.map(item => <button type="button" key={item.id} className={`brand-filter-chip ${String(item.id) === filters.brandId ? 'active' : ''}`} onClick={() => update({ brandId: String(item.id) === filters.brandId ? '' : item.id })}>{item.name}</button>)}</div>{brands.length > 6 && <button className="link-button" onClick={() => setBrandExpanded(!brandExpanded)}>{brandExpanded ? 'Thu gọn' : 'Xem thêm'}</button>}</section>
        <section className="filter-section"><h3>Mức giá</h3><div className="price-presets">{PRICE_PRESETS.map(([id, label, min, max]) => <label key={id}><input type="radio" name="pricePreset" checked={activePreset === id} onChange={() => update({ minPrice: min, maxPrice: max })} />{label}</label>)}</div></section>
        <section className="filter-section"><h3>Nguồn / nhà bán</h3><input className="form-control" value={filters.retailer} onChange={e => update({ retailer: e.target.value })} placeholder="Nhập tên nhà bán" /></section>
        <section className="filter-section"><label className="featured-filter"><input type="checkbox" checked={filters.featuredOnly} onChange={e => update({ featuredOnly: e.target.checked })} /> Sản phẩm nổi bật</label></section>
      </aside>
      <section className="search-results-content"><div className="search-results-toolbar"><strong>{result.totalCount.toLocaleString('vi-VN')} sản phẩm</strong><label>Sắp xếp <select className="form-control" value={filters.sortBy} onChange={e => update({ sortBy: e.target.value })}><option value="rank">Xếp hạng cao nhất</option><option value="score">Điểm kỹ thuật cao nhất</option><option value="pp">Hiệu năng / Giá</option><option value="sold">Bán chạy nhất</option><option value="price_asc">Giá thấp đến cao</option><option value="price_desc">Giá cao đến thấp</option><option value="newest">Mới nhất</option></select></label></div>
        {error && <p className="search-error" role="alert">{error}</p>}{loading ? <div className="loading-state">Đang tải kết quả…</div> : result.items?.length ? <div className="product-grid">{result.items.map(product => <ProductCard key={product.id} product={product} openProduct={openProduct} />)}</div> : <div className="search-empty"><strong>Chưa tìm thấy sản phẩm phù hợp</strong><span>Thử từ khóa khác hoặc điều chỉnh bộ lọc.</span></div>}
        {pageCount > 1 && <div className="pagination"><Button variant="outline" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}><ChevronLeft size={16} /> Trước</Button><span>Trang {filters.page} / {pageCount}</span><Button variant="outline" disabled={filters.page >= pageCount} onClick={() => update({ page: filters.page + 1 })}>Sau <ChevronRight size={16} /></Button></div>}
      </section>
    </div>
  </div>
}
