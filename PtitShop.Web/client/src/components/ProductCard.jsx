import { GitCompareArrows, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { money } from '@/lib/api'
import { useShop } from '@/context/ShopContext'

export function ProductCard({ product, openProduct }) {
  const { user, compareIds, toggleCompare, notify, request, setCart } = useShop()
  const admin = user?.role === 'Admin'
  const discount = product.originalPrice > product.price ? Math.round((product.originalPrice - product.price) / product.originalPrice * 100) : 0
  async function add() {
    if (!user) { window.dispatchEvent(new CustomEvent('ptit:open-auth')); notify('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.', 'error'); return }
    try {
      const cart = await request('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity: 1 }) })
      setCart(cart); window.dispatchEvent(new CustomEvent('ptit:reveal-header')); notify(`Đã thêm vào giỏ hàng: ${product.name}`, 'success', { label: 'Xem giỏ hàng', onClick: () => window.dispatchEvent(new CustomEvent('ptit:open-cart')) })
    } catch (err) { notify(err.message, 'error') }
  }
  return <article className="product-card">
    <button type="button" className="product-thumb" onClick={() => openProduct(product.id)} aria-label={`Xem chi tiết ${product.name}`}>
      {product.imageUrl ? <img loading="lazy" decoding="async" src={product.imageUrl} alt={product.name} onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false }} /> : null}
      <span className="product-placeholder" hidden={Boolean(product.imageUrl)}>Hình ảnh đang cập nhật</span>
      {product.rank && <span className={`rank-badge ${product.rank <= 3 ? 'top3' : ''}`}>Hạng #{product.rank}</span>}
      {product.score != null && <span className="score-badge">★ {Number(product.score).toFixed(1)}đ</span>}
      {discount > 0 && <span className="discount-badge">-{discount}%</span>}
    </button>
    <div className="product-body">
      <div className="product-meta"><span>{product.categoryName}</span><strong>{product.isFeatured ? <span className="featured-tag">Nổi bật</span> : product.brandName}</strong></div>
      <button type="button" className="product-title" onClick={() => openProduct(product.id)}>{product.name}</button>
      <div className="spec-chips">{(product.highlightSpecs || []).slice(0, 3).map(spec => <span className="spec-chip" key={`${spec.fieldName}-${spec.value}`}>{spec.fieldName}: <b>{spec.value}</b></span>)}</div>
      <div className="price-row"><span className="price-current">{money(product.price)}</span>{discount > 0 && <del className="price-old">{money(product.originalPrice)}</del>}</div>
      <div className="product-substats"><span>{product.ppScore ? <>P/P: <b>{Number(product.ppScore).toFixed(2)}</b></> : ''}</span><span>Đã bán: {Number(product.soldUnits || 0).toLocaleString('vi-VN')}</span></div>
      {!admin && <div className="product-actions"><Button className="btn btn-primary btn-sm" onClick={add}><ShoppingCart size={15} /> Thêm giỏ</Button><Button variant="outline" className={`btn btn-sm ${compareIds.includes(product.id) ? 'btn-secondary' : 'btn-outline'}`} onClick={() => { toggleCompare(product.id); window.dispatchEvent(new CustomEvent('ptit:reveal-header')) }}><GitCompareArrows size={15} />{compareIds.includes(product.id) ? 'Đã chọn' : 'So sánh'}</Button></div>}
    </div>
  </article>
}
