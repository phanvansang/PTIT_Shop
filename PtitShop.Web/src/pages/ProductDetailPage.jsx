import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, CheckCircle2, ExternalLink, GitCompareArrows, LoaderCircle, PackageCheck, Search, ShoppingCart, Star, Tag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { money } from '@/lib/api'
import { useShop } from '@/context/ShopContext'

const sourceMetric = label => /giá tại nguồn/i.test(String(label || ''))

export function ProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { request, user, notify, addProductToCart, compareIds, toggleCompare } = useShop()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)

  const loadProduct = useCallback(async () => {
    setLoading(true); setError('')
    try { setProduct(await request(`/api/products/${id}`)) } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [id, request])
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    loadProduct()
  }, [loadProduct])

  const groupedSpecs = useMemo(() => {
    const seen = new Set()
    return (product?.specs || []).reduce((groups, spec) => {
      const field = String(spec.fieldName || '').trim()
      const value = String(spec.value || '').trim()
      const key = `${field.toLocaleLowerCase('vi-VN')}|${value.toLocaleLowerCase('vi-VN')}`
      if (!field || !value || sourceMetric(field) || seen.has(key)) return groups
      seen.add(key)
      const section = spec.sectionName || 'Thông số kỹ thuật'
      ;(groups[section] ||= []).push(spec)
      return groups
    }, {})
  }, [product])
  const metrics = (product?.scoreMetrics || []).filter(metric => !sourceMetric(metric.label))
  const galleryImages = [...new Set((product?.images || []).map(image => typeof image === 'string' ? image : image.url).filter(Boolean))]
  const [selectedImage, setSelectedImage] = useState('')
  const [zoomOpen, setZoomOpen] = useState(false)
  // oxlint-disable-next-line react/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { setSelectedImage(galleryImages[0] || product?.imageUrl || '') }, [product?.id])

  async function addToCart() {
    try { await addProductToCart(product); notify(`Đã thêm vào giỏ hàng: ${product.name}`) } catch (err) { notify(err.message, 'error') }
  }
  async function submitReview(event) {
    event.preventDefault()
    if (!user) { window.dispatchEvent(new CustomEvent('ptit:open-auth', { detail: { returnTo: `/products/${id}` } })); return }
    setReviewBusy(true)
    try {
      await request(`/api/products/${id}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(rating), comment }) })
      setComment(''); notify('Cảm ơn bạn đã đánh giá!'); await loadProduct()
    } catch (err) { notify(err.message, 'error') } finally { setReviewBusy(false) }
  }

  if (loading) return <main className="product-page container"><div className="loading-state"><LoaderCircle className="spin" /> Đang tải thông tin sản phẩm…</div></main>
  if (error || !product) return <main className="product-page container"><div className="product-page-error"><p className="form-error" role="alert">{error || 'Không tìm thấy sản phẩm.'}</p><Button variant="outline" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Quay lại</Button></div></main>

  return <main className="product-page container">
    <nav className="product-breadcrumb"><Link to="/">Trang chủ</Link><span>/</span><Link to={`/search?categoryId=${product.categoryId}`}>{product.categoryName}</Link><span>/</span><strong>{product.name}</strong></nav>
    <button type="button" className="product-back-link" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Quay lại danh sách</button>
    <section className="product-hero-card">
      <div className="product-gallery"><div className="product-main-image" onClick={() => selectedImage && setZoomOpen(true)} role={selectedImage ? 'button' : undefined} tabIndex={selectedImage ? 0 : undefined} onKeyDown={event => event.key === 'Enter' && selectedImage && setZoomOpen(true)}>{selectedImage ? <><img src={selectedImage} alt={product.name} /><span className="product-zoom-hint"><Search size={15} /> Phóng to</span></> : <span>Hình ảnh đang cập nhật</span>}</div>{galleryImages.length > 1 && <div className="product-thumbnails" aria-label="Các ảnh sản phẩm">{galleryImages.map((image, index) => <button type="button" key={image} className={selectedImage === image ? 'active' : ''} onClick={() => setSelectedImage(image)}><img src={image} alt={`${product.name} ${index + 1}`} /></button>)}</div>}<div className="product-image-caption">{galleryImages.length ? `${galleryImages.length} ảnh sản phẩm · Bấm ảnh để phóng to` : 'Bấm ảnh để phóng to'}</div></div>
      <div className="product-main-summary"><div className="product-kicker"><span>{product.categoryIcon} {product.categoryName}</span>{product.isFeatured && <b><Star size={14} /> Nổi bật</b>}</div><h1>{product.name}</h1><p className="product-sku">SKU: {product.sku}</p><div className="product-price-row"><strong>{money(product.price)}</strong>{product.originalPrice > product.price && <del>{money(product.originalPrice)}</del>}<span>{product.priceMillionDisplay} triệu</span></div><p className="product-description">{product.description || 'Sản phẩm đang được cập nhật thông tin mô tả.'}</p><div className="product-availability"><span><PackageCheck size={18} /> {product.stockQuantity > 0 ? `Còn ${product.stockQuantity} sản phẩm` : 'Tạm hết hàng'}</span><span>Đã bán {product.soldDisplay || Number(product.soldUnits || 0).toLocaleString('vi-VN')}</span></div><div className="product-action-row"><Button disabled={!product.stockQuantity} onClick={addToCart}><ShoppingCart size={17} /> Thêm vào giỏ hàng</Button><Button variant="outline" onClick={() => toggleCompare(product.id, product.categoryId)}><GitCompareArrows size={17} /> {compareIds.includes(product.id) ? 'Đã chọn so sánh' : 'Thêm so sánh'}</Button></div><div className="product-source-links">{product.retailerUrl && <a href={product.retailerUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Xem tại {product.retailer}</a>}{product.sourceUrl && <a href={product.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Nguồn thông tin</a>}</div></div>
    </section>
    {zoomOpen && <div className="product-lightbox" role="dialog" aria-modal="true" aria-label="Phóng to ảnh sản phẩm" onClick={() => setZoomOpen(false)}><button type="button" className="product-lightbox-close" aria-label="Đóng ảnh phóng to" onClick={() => setZoomOpen(false)}><X size={22} /></button><img src={selectedImage} alt={product.name} onClick={event => event.stopPropagation()} /></div>}
    <section className="product-insights"><article><span><Star size={17} /></span><strong>{product.score ?? '—'}</strong><small>Điểm kỹ thuật</small></article><article><span><Tag size={17} /></span><strong>{product.ppScore ?? '—'}</strong><small>P/P hiệu năng / giá</small></article><article><span><CheckCircle2 size={17} /></span><strong>{product.rank ? `#${product.rank}` : '—'}</strong><small>Xếp hạng sản phẩm</small></article><article><span><CalendarDays size={17} /></span><strong>{product.checkedOn ? new Date(product.checkedOn).toLocaleDateString('vi-VN') : '—'}</strong><small>Ngày kiểm tra dữ liệu</small></article></section>
    {metrics.length > 0 && <section className="product-section"><div className="product-section-heading"><span className="section-kicker">ĐÁNH GIÁ DỮ LIỆU</span><h2>Các chỉ số nổi bật</h2></div><div className="product-metrics-grid">{metrics.map(metric => <article key={`${metric.label}-${metric.value}`}><strong>{metric.value}</strong><span>{metric.label}</span></article>)}</div></section>}
    <section className="product-section"><div className="product-section-heading"><span className="section-kicker">THÔNG TIN CHI TIẾT</span><h2>Thông số kỹ thuật</h2></div>{Object.entries(groupedSpecs).length ? <div className="product-spec-groups">{Object.entries(groupedSpecs).map(([section, specs]) => <article key={section}><h3>{section}</h3><table><tbody>{specs.map((spec, index) => <tr key={spec.id || `${spec.fieldName}-${index}`}><th>{spec.fieldName}</th><td>{spec.value}{spec.unit && !String(spec.value).includes(spec.unit) ? ` ${spec.unit}` : ''}</td></tr>)}</tbody></table></article>)}</div> : <p className="empty-state">Chưa có thông số kỹ thuật.</p>}</section>
    <section className="product-section review-panel"><div className="product-section-heading"><span className="section-kicker">PHẢN HỒI KHÁCH HÀNG</span><h2>Đánh giá sản phẩm <small>({product.reviewCount || 0})</small></h2></div><form className="product-review-form" onSubmit={submitReview}><select className="form-control" value={rating} onChange={event => setRating(event.target.value)} aria-label="Số sao"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select><Input value={comment} onChange={event => setComment(event.target.value)} placeholder={user ? 'Chia sẻ trải nghiệm của bạn…' : 'Đăng nhập để viết đánh giá…'} required /><Button type="submit" disabled={reviewBusy}>{reviewBusy ? 'Đang gửi…' : 'Gửi đánh giá'}</Button></form>{product.reviews?.length ? <div className="product-review-list">{product.reviews.map(review => <article key={review.id}><div><strong>{review.userFullName}</strong><span>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span></div><time>{new Date(review.createdAt).toLocaleDateString('vi-VN')}</time><p>{review.comment}</p></article>)}</div> : <p className="empty-state">Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ trải nghiệm.</p>}</section>
  </main>
}
