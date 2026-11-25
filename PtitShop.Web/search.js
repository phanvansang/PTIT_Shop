let cachedSearchUser = null;
try { cachedSearchUser = JSON.parse(localStorage.getItem('ptit_user') || 'null'); } catch { cachedSearchUser = null; }

const searchState = {
  page: 1, pageSize: 20, search: '', categoryId: '', brandId: '', retailer: '',
  minPrice: '', maxPrice: '', sortBy: 'rank', featuredOnly: false,
  token: localStorage.getItem('ptit_token') || null,
  user: cachedSearchUser,
  brands: [],
  brandsExpanded: false,
  compareIds: (() => { try { return JSON.parse(localStorage.getItem('ptit_compare') || '[]').map(Number); } catch { return []; } })(),
  cart: { items: [], totalItems: 0, totalAmount: 0 }
};

function searchFmtVnd(value) {
  return Number(value || 0).toLocaleString('vi-VN') + ' ₫';
}

function searchEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

async function searchApi(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (searchState.token) headers.Authorization = `Bearer ${searchState.token}`;
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Lỗi ${response.status}`);
  return data;
}

function searchToast(message, type = '') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.getElementById('toast-container').appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function updateSearchSubmitState() {
  const input = document.getElementById('searchInput');
  const button = document.getElementById('searchSubmitButton');
  const canSearch = Boolean(input.value.trim());
  button.disabled = !canSearch;
  button.setAttribute('aria-disabled', String(!canSearch));
}

function showSearchCartAddedToast(productName) {
  const toast = document.createElement('div');
  toast.className = 'toast toast-cart-added';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  const icon = document.createElement('span');
  icon.className = 'toast-cart-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '✓';
  const copy = document.createElement('div');
  copy.className = 'toast-cart-copy';
  const title = document.createElement('strong');
  title.textContent = 'Đã thêm vào giỏ hàng';
  const name = document.createElement('span');
  name.textContent = productName || 'Sản phẩm';
  const action = document.createElement('button');
  action.className = 'toast-cart-action';
  action.type = 'button';
  action.textContent = 'Xem giỏ hàng';
  action.addEventListener('click', () => { toast.remove(); openSearchCart(); });
  copy.append(title, name);
  toast.append(icon, copy, action);
  document.getElementById('toast-container').appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

async function initSearchPage() {
  const params = new URLSearchParams(location.search);
  searchState.search = params.get('q') || '';
  searchState.categoryId = params.get('categoryId') || '';
  searchState.brandId = params.get('brandId') || '';
  searchState.retailer = params.get('retailer') || '';
  searchState.minPrice = params.get('minPrice') || '';
  searchState.maxPrice = params.get('maxPrice') || '';
  searchState.sortBy = params.get('sortBy') || 'rank';
  searchState.featuredOnly = params.get('featuredOnly') === 'true';
  searchState.page = Math.max(1, Number(params.get('page')) || 1);

  document.getElementById('searchInput').value = searchState.search;
  updateSearchSubmitState();
  document.getElementById('categoryFilter').value = searchState.categoryId;
  document.getElementById('retailerFilter').value = searchState.retailer;
  document.getElementById('sortBy').value = searchState.sortBy;
  document.getElementById('featuredOnly').checked = searchState.featuredOnly;
  updateSearchCompareBadge();
  try {
    if (searchState.user) {
      const accountLink = document.querySelector('.search-account-link');
      accountLink.href = '/';
      accountLink.setAttribute('aria-label', 'Mở menu tài khoản');
    }
  } catch { /* storage may be disabled; keep the sign-in link */ }
  if (searchState.user?.role === 'Admin') {
    document.getElementById('searchCompareButton').hidden = true;
    document.getElementById('searchCartButton').hidden = true;
  }

  try {
    const [categories, brands] = await Promise.all([
      searchApi('/api/categories'), searchApi('/api/brands')
    ]);
    document.getElementById('categoryFilter').innerHTML = '<option value="">Tất cả danh mục</option>' + categories.map(item =>
      `<option value="${item.id}">${searchEscape(item.name)} (${item.productCount})</option>`).join('');
    searchState.brands = brands;
    renderBrandFilters();
    document.getElementById('categoryFilter').value = searchState.categoryId;
    syncPriceControlsFromState();
    await Promise.all([loadSearchResults(), searchState.user?.role === 'Customer' ? loadSearchCart() : Promise.resolve()]);
  } catch (error) {
    document.getElementById('searchProductGrid').innerHTML = `<p class="search-error">${searchEscape(error.message)}</p>`;
    document.getElementById('searchSummary').textContent = 'Không tải được kết quả.';
  }
}

function writeSearchUrl() {
  const params = new URLSearchParams();
  if (searchState.search) params.set('q', searchState.search);
  if (searchState.categoryId) params.set('categoryId', searchState.categoryId);
  if (searchState.brandId) params.set('brandId', searchState.brandId);
  if (searchState.retailer) params.set('retailer', searchState.retailer);
  if (searchState.minPrice) params.set('minPrice', searchState.minPrice);
  if (searchState.maxPrice) params.set('maxPrice', searchState.maxPrice);
  if (searchState.featuredOnly) params.set('featuredOnly', 'true');
  if (searchState.sortBy !== 'rank') params.set('sortBy', searchState.sortBy);
  if (searchState.page > 1) params.set('page', String(searchState.page));
  const query = params.toString();
  history.replaceState(null, '', `/search.html${query ? `?${query}` : ''}`);
}

async function loadSearchResults() {
  writeSearchUrl();
  const grid = document.getElementById('searchProductGrid');
  grid.innerHTML = '<p class="search-loading">Đang tải sản phẩm…</p>';
  document.getElementById('searchQueryLabel').textContent = searchState.search
    ? `Từ khóa: “${searchState.search}”` : 'Khám phá toàn bộ sản phẩm gia dụng';
  document.title = searchState.search ? `Tìm “${searchState.search}” — PTIT Shop` : 'Tất cả sản phẩm — PTIT Shop';

  const skuMatch = searchState.search.match(/^sku:\s*(.+)$/i);
  if (skuMatch) {
    try {
      const product = await searchApi(`/api/products/by-sku/${encodeURIComponent(skuMatch[1].trim())}`);
      renderSearchProducts({ items: [product], totalCount: 1, page: 1, totalPages: 1 });
    } catch (error) {
      grid.innerHTML = `<p class="search-empty">${searchEscape(error.message)}</p>`;
      document.getElementById('searchSummary').textContent = 'Không tìm thấy sản phẩm theo SKU.';
      document.getElementById('searchResultCount').textContent = '0 sản phẩm';
      document.getElementById('searchPagination').innerHTML = '';
    }
    return;
  }

  const params = new URLSearchParams({ page: searchState.page, pageSize: searchState.pageSize, sortBy: searchState.sortBy });
  if (searchState.search) params.set('search', searchState.search);
  if (searchState.categoryId) params.set('categoryId', searchState.categoryId);
  if (searchState.brandId) params.set('brandId', searchState.brandId);
  if (searchState.retailer) params.set('retailer', searchState.retailer);
  if (searchState.minPrice) params.set('minPrice', searchState.minPrice);
  if (searchState.maxPrice) params.set('maxPrice', searchState.maxPrice);
  if (searchState.featuredOnly) params.set('featuredOnly', 'true');
  try {
    renderSearchProducts(await searchApi(`/api/products?${params}`));
  } catch (error) {
    grid.innerHTML = `<p class="search-error">${searchEscape(error.message)}</p>`;
    document.getElementById('searchSummary').textContent = 'Không tải được kết quả.';
  }
}

function renderSearchProducts(result) {
  const grid = document.getElementById('searchProductGrid');
  const items = result.items || [];
  const totalCount = result.totalCount || 0;
  document.getElementById('searchResultCount').textContent = `${totalCount.toLocaleString('vi-VN')} sản phẩm`;
  document.getElementById('searchSummary').textContent = totalCount
    ? `Hiển thị ${items.length} trong ${totalCount.toLocaleString('vi-VN')} sản phẩm`
    : 'Không tìm thấy sản phẩm phù hợp.';
  if (!items.length) {
    grid.innerHTML = '<div class="search-empty"><strong>Chưa tìm thấy sản phẩm phù hợp</strong><span>Thử từ khóa khác hoặc điều chỉnh bộ lọc.</span></div>';
    document.getElementById('searchPagination').innerHTML = '';
    return;
  }

  grid.innerHTML = items.map(product => {
    const discount = product.originalPrice > product.price
      ? Math.round((product.originalPrice - product.price) / product.originalPrice * 100) : 0;
    const highlights = product.highlightSpecs || [];
    const shoppingActions = searchState.user?.role === 'Admin' ? '' : `<button class="btn btn-primary btn-sm" onclick="addSearchProductToCart(${product.id})">Thêm giỏ</button><button class="btn ${searchState.compareIds.includes(product.id) ? 'btn-secondary' : 'btn-outline'} btn-sm search-compare-toggle" data-compare-id="${product.id}" onclick="toggleSearchCompare(${product.id})">${searchState.compareIds.includes(product.id) ? 'Đã chọn' : 'So sánh'}</button>`;
    return `<article class="product-card">
      <button type="button" class="product-thumb" onclick="openSearchProductDetail(${product.id})" aria-label="Xem ${searchEscape(product.name)}">
        ${product.imageUrl ? `<img loading="lazy" src="${searchEscape(product.imageUrl)}" alt="${searchEscape(product.name)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><span class="product-placeholder" hidden>Không tải được ảnh</span>` : '<span class="product-placeholder">Hình ảnh đang cập nhật</span>'}
        ${product.rank ? `<span class="rank-badge ${product.rank <= 3 ? 'top3' : ''}">Hạng #${product.rank}</span>` : ''}
        ${product.score ? `<span class="score-badge">★ ${Number(product.score).toFixed(1)}đ</span>` : ''}
      </button>
      <div class="product-body">
        <div class="product-meta"><span>${searchEscape(product.categoryName)}</span><strong>${product.isFeatured ? '<span class="featured-tag">Nổi bật</span>' : searchEscape(product.brandName || '')}</strong></div>
        <button type="button" class="product-title" onclick="openSearchProductDetail(${product.id})">${searchEscape(product.name)}</button>
        <div class="spec-chips">${highlights.slice(0, 3).map(spec => `<span class="spec-chip">${searchEscape(spec.fieldName)}: <b>${searchEscape(spec.value)}</b></span>`).join('')}</div>
        <div class="price-row"><span class="price-current">${searchFmtVnd(product.price)}</span>${discount ? `<span class="price-old">${searchFmtVnd(product.originalPrice)}</span><span class="discount-badge">-${discount}%</span>` : ''}</div>
        <div class="product-substats"><span>${product.ppScore ? `P/P: <b>${Number(product.ppScore).toFixed(2)}</b>` : ''}</span><span>Đã bán: ${Number(product.soldUnits || 0).toLocaleString('vi-VN')}</span></div>
        <div class="product-actions">${shoppingActions}<button class="btn btn-outline btn-sm" onclick="openSearchProductDetail(${product.id})">Xem chi tiết</button></div>
      </div>
    </article>`;
  }).join('');
  renderSearchPagination(result.page || searchState.page, result.totalPages || 1);
}

function renderSearchPagination(current, total) {
  const el = document.getElementById('searchPagination');
  if (total <= 1) { el.innerHTML = ''; return; }
  const buttons = [`<button class="btn btn-outline btn-sm" ${current <= 1 ? 'disabled' : ''} onclick="goSearchPage(${current - 1})">← Trước</button>`];
  for (let i = Math.max(1, current - 2); i <= Math.min(total, current + 2); i++)
    buttons.push(`<button class="btn ${i === current ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="goSearchPage(${i})">${i}</button>`);
  buttons.push(`<button class="btn btn-outline btn-sm" ${current >= total ? 'disabled' : ''} onclick="goSearchPage(${current + 1})">Sau →</button>`);
  el.innerHTML = buttons.join('');
}

function renderBrandFilters() {
  const grid = document.getElementById('brandFilterGrid');
  const brands = searchState.brands || [];
  const visible = searchState.brandsExpanded ? brands : brands.slice(0, 6);
  grid.innerHTML = `<button type="button" class="brand-filter-chip ${searchState.brandId ? '' : 'active'}" onclick="selectSearchBrand('')">Tất cả</button>` +
    visible.map(brand => `<button type="button" class="brand-filter-chip ${String(brand.id) === String(searchState.brandId) ? 'active' : ''}" onclick="selectSearchBrand('${brand.id}')">${searchEscape(brand.name)}</button>`).join('');
  const more = document.getElementById('showMoreBrands');
  more.hidden = brands.length <= 6;
  more.textContent = searchState.brandsExpanded ? 'Thu gọn' : 'Xem thêm';
}

function selectSearchBrand(brandId) {
  searchState.brandId = brandId ? String(brandId) : '';
  searchState.page = 1;
  renderBrandFilters();
  loadSearchResults();
}

function toggleMoreBrands() {
  searchState.brandsExpanded = !searchState.brandsExpanded;
  renderBrandFilters();
}

function toggleFilterSection(contentId, button) {
  const content = document.getElementById(contentId);
  const collapsed = content.hidden = !content.hidden;
  button.setAttribute('aria-expanded', String(!collapsed));
  button.classList.toggle('collapsed', collapsed);
}

const PRICE_PRESETS = {
  all: { min: '', max: '' },
  under1: { min: '', max: '999999' },
  '1to3': { min: '1000000', max: '2999999' },
  '3to5': { min: '3000000', max: '4999999' },
  '5to10': { min: '5000000', max: '9999999' },
  '10to20': { min: '10000000', max: '20000000' },
  over20: { min: '20000001', max: '' }
};
const PRICE_SLIDER_MAX = 500000000;
const PRICE_SLIDER_STEP = 100000;

function setPricePresetChecks(activeKey = '') {
  document.querySelectorAll('input[name="pricePreset"]').forEach(input => { input.checked = input.value === activeKey; });
}

function currentPricePreset() {
  return Object.entries(PRICE_PRESETS).find(([, value]) => value.min === searchState.minPrice && value.max === searchState.maxPrice)?.[0] || '';
}

function syncPriceTrack() {
  const low = Math.min(PRICE_SLIDER_MAX, Math.max(0, Number(searchState.minPrice) || 0));
  const high = Math.min(PRICE_SLIDER_MAX, Math.max(low, searchState.maxPrice ? Number(searchState.maxPrice) : PRICE_SLIDER_MAX));
  const lowPct = low / PRICE_SLIDER_MAX * 100;
  const highPct = high / PRICE_SLIDER_MAX * 100;
  document.getElementById('minPriceRange').value = String(low);
  document.getElementById('maxPriceRange').value = String(high);
  const isUnfiltered = low === 0 && high === PRICE_SLIDER_MAX;
  document.getElementById('priceRangeTrack').style.background = isUnfiltered
    ? '#d9dce3'
    : `linear-gradient(90deg,#d9dce3 ${lowPct}%,#a3344d ${lowPct}%,#a3344d ${highPct}%,#d9dce3 ${highPct}%)`;
}

function syncPriceControlsFromState() {
  setPricePresetChecks(currentPricePreset() || (!searchState.minPrice && !searchState.maxPrice ? 'all' : ''));
  syncPriceTrack();
}

function selectPricePreset(key) {
  const range = PRICE_PRESETS[key] || PRICE_PRESETS.all;
  searchState.minPrice = range.min;
  searchState.maxPrice = range.max;
  setPricePresetChecks(key);
  syncPriceTrack();
  applySearchFilters();
}

function syncPriceFromSlider(which) {
  const minRange = document.getElementById('minPriceRange');
  const maxRange = document.getElementById('maxPriceRange');
  if (Number(minRange.value) > Number(maxRange.value) - PRICE_SLIDER_STEP) {
    if (which === 'min') minRange.value = String(Math.max(0, Number(maxRange.value) - PRICE_SLIDER_STEP));
    else maxRange.value = String(Math.min(PRICE_SLIDER_MAX, Number(minRange.value) + PRICE_SLIDER_STEP));
  }
  searchState.minPrice = Number(minRange.value) === 0 ? '' : minRange.value;
  searchState.maxPrice = Number(maxRange.value) === PRICE_SLIDER_MAX ? '' : maxRange.value;
  setPricePresetChecks(currentPricePreset());
  syncPriceTrack();
}

function readSearchFilters() {
  searchState.search = document.getElementById('searchInput').value.trim();
  searchState.categoryId = document.getElementById('categoryFilter').value;
  searchState.retailer = document.getElementById('retailerFilter').value.trim();
  searchState.sortBy = document.getElementById('sortBy').value;
  searchState.featuredOnly = document.getElementById('featuredOnly').checked;
  searchState.page = 1;
}

function applySearchFilters() { readSearchFilters(); loadSearchResults(); }
function goSearchPage(page) { searchState.page = page; loadSearchResults(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function resetSearchFilters() {
  document.getElementById('categoryFilter').value = '';
  searchState.brandId = '';
  searchState.brandsExpanded = false;
  renderBrandFilters();
  document.getElementById('retailerFilter').value = '';
  searchState.minPrice = '';
  searchState.maxPrice = '';
  setPricePresetChecks('all');
  syncPriceTrack();
  document.getElementById('featuredOnly').checked = false;
  document.getElementById('sortBy').value = 'rank';
  applySearchFilters();
}

function closeSearchProductDetail() {
  document.getElementById('searchDetailModal').classList.remove('open');
}

async function openSearchProductDetail(id) {
  const modal = document.getElementById('searchDetailModal');
  const body = document.getElementById('searchDetailBody');
  modal.classList.add('open');
  body.innerHTML = '<div class="search-loading">Đang tải thông tin sản phẩm…</div>';
  try {
    const product = await searchApi(`/api/products/${id}`);
    document.getElementById('searchDetailTitle').textContent = product.name;
    const groupedSpecs = {};
    (product.specs || []).forEach(spec => {
      if (!groupedSpecs[spec.sectionName]) groupedSpecs[spec.sectionName] = [];
      groupedSpecs[spec.sectionName].push(spec);
    });
    const reviews = (product.reviews || []).slice(0, 5);
    body.innerHTML = `
      <div class="search-detail-overview">
        <div class="search-detail-image">${product.imageUrl ? `<img src="${searchEscape(product.imageUrl)}" alt="${searchEscape(product.name)}" />` : '<span>Hình ảnh đang cập nhật</span>'}</div>
        <div class="search-detail-summary">
          <div class="search-detail-meta">${searchEscape(product.categoryIcon || '')} ${searchEscape(product.categoryName)} · ${searchEscape(product.brandName || 'Không rõ thương hiệu')}</div>
          <div class="search-detail-sku">SKU: <code>${searchEscape(product.sku)}</code>${product.retailer ? ` · Nguồn: ${searchEscape(product.retailer)}` : ''}</div>
          <div class="search-detail-prices"><strong>${searchFmtVnd(product.price)}</strong>${product.originalPrice > product.price ? `<del>${searchFmtVnd(product.originalPrice)}</del>` : ''}</div>
          <p>${searchEscape(product.description || 'Thông tin chi tiết sản phẩm đang được cập nhật.')}</p>
          <div class="search-detail-stock">${product.stockQuantity > 0 ? `Còn ${Number(product.stockQuantity).toLocaleString('vi-VN')} sản phẩm` : 'Tạm hết hàng'} · Đã bán ${Number(product.soldUnits || 0).toLocaleString('vi-VN')} · ${Number(product.averageRating || 0).toFixed(1)} ★ (${product.reviewCount || 0} đánh giá)</div>
          <button class="btn btn-primary" type="button" onclick="addSearchProductToCart(${product.id})">Thêm vào giỏ hàng</button>
        </div>
      </div>
      ${product.scoreMetrics?.length ? `<div class="search-detail-metrics">${product.scoreMetrics.map(metric => `<div><strong>${searchEscape(metric.value)}</strong><span>${searchEscape(metric.label)}</span></div>`).join('')}</div>` : ''}
      <section class="search-detail-specs"><h3>Thông số kỹ thuật</h3>${Object.keys(groupedSpecs).length ? Object.entries(groupedSpecs).map(([section, specs]) => `<h4>${searchEscape(section)}</h4><table class="spec-table">${specs.map(spec => `<tr><th>${searchEscape(spec.fieldName)}</th><td>${searchEscape(spec.value)}${spec.unit ? ` ${searchEscape(spec.unit)}` : ''}</td></tr>`).join('')}</table>`).join('') : '<p>Chưa có thông số chi tiết.</p>'}</section>
      <section class="search-detail-reviews"><h3>Đánh giá khách hàng</h3>${reviews.length ? reviews.map(review => `<article><div><strong>${searchEscape(review.userFullName)}</strong><span>${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</span></div><p>${searchEscape(review.comment)}</p></article>`).join('') : '<p>Chưa có đánh giá nào.</p>'}</section>`;
  } catch (error) {
    body.innerHTML = `<p class="search-error">${searchEscape(error.message)}</p>`;
  }
}

async function addSearchProductToCart(productId) {
  if (!searchState.token) { location.href = '/?auth=1'; return; }
  try {
    searchState.cart = await searchApi('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity: 1 }) });
    updateSearchCartBadge(true);
    renderSearchCart();
    document.body.classList.remove('header-hidden');
    const addedItem = searchState.cart.items?.find(item => Number(item.productId) === Number(productId));
    showSearchCartAddedToast(addedItem?.productName);
  } catch (error) { searchToast(error.message, 'error'); }
}

function updateSearchCartBadge(animate = false) {
  const badge = document.getElementById('searchCartCount');
  badge.textContent = searchState.cart.totalItems || 0;
  if (animate) {
    badge.classList.remove('cart-count-pop');
    void badge.offsetWidth;
    badge.classList.add('cart-count-pop');
    setTimeout(() => badge.classList.remove('cart-count-pop'), 500);
  }
}

function updateSearchCompareBadge() {
  document.getElementById('searchCompareCount').textContent = searchState.compareIds.length;
}

async function loadSearchCart() {
  if (!searchState.token || searchState.user?.role !== 'Customer') return;
  try {
    searchState.cart = await searchApi('/api/cart');
    updateSearchCartBadge();
    renderSearchCart();
  } catch (error) { searchToast(error.message, 'error'); }
}

function openSearchCart() {
  if (searchState.user?.role === 'Admin') return;
  if (!searchState.token) { location.href = '/?auth=1'; return; }
  document.getElementById('searchCartDrawer').classList.add('open');
  loadSearchCart();
}

function closeSearchCart() { document.getElementById('searchCartDrawer').classList.remove('open'); }

function renderSearchCart() {
  const body = document.getElementById('searchCartBody');
  const items = searchState.cart.items || [];
  document.getElementById('searchCartTotal').textContent = searchFmtVnd(searchState.cart.totalAmount || 0);
  document.getElementById('searchClearCartButton').hidden = items.length === 0;
  document.getElementById('searchCheckoutButton').disabled = items.length === 0;
  updateSearchCartBadge();
  if (!items.length) {
    body.innerHTML = '<p class="search-cart-empty">Giỏ hàng của bạn đang trống.</p>';
    return;
  }
  body.innerHTML = items.map(item => `<article class="search-cart-item">
    <div class="search-cart-thumb">${item.imageUrl ? `<img src="${searchEscape(item.imageUrl)}" alt="${searchEscape(item.productName)}" />` : searchEscape(item.categoryIcon || '▣')}</div>
    <div class="search-cart-item-main"><strong>${searchEscape(item.productName)}</strong><small>${searchFmtVnd(item.unitPrice)} · Còn ${item.stockQuantity}</small>
      <div class="search-cart-item-actions"><button type="button" onclick="updateSearchCartItem(${item.id},${item.quantity - 1})">−</button><span>${item.quantity}</span><button type="button" onclick="updateSearchCartItem(${item.id},${item.quantity + 1})">+</button><button class="search-cart-remove" type="button" onclick="removeSearchCartItem(${item.id})">Xóa</button><b>${searchFmtVnd(item.subtotal)}</b></div>
    </div>
  </article>`).join('');
}

async function updateSearchCartItem(itemId, quantity) {
  if (quantity < 1) return removeSearchCartItem(itemId);
  try {
    searchState.cart = await searchApi(`/api/cart/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ quantity }) });
    renderSearchCart();
  } catch (error) { searchToast(error.message, 'error'); }
}

async function removeSearchCartItem(itemId) {
  try {
    searchState.cart = await searchApi(`/api/cart/items/${itemId}`, { method: 'DELETE' });
    renderSearchCart();
  } catch (error) { searchToast(error.message, 'error'); }
}

async function clearSearchCart() {
  if (!searchState.cart.items?.length || !confirm('Xóa tất cả sản phẩm khỏi giỏ hàng?')) return;
  try {
    await searchApi('/api/cart', { method: 'DELETE' });
    searchState.cart = { items: [], totalItems: 0, totalAmount: 0 };
    renderSearchCart();
    searchToast('Đã xóa toàn bộ giỏ hàng.');
  } catch (error) { searchToast(error.message, 'error'); }
}

function openSearchCheckout() {
  if (!searchState.cart.items?.length) return;
  document.getElementById('searchCheckoutName').value = searchState.user?.fullName || '';
  document.getElementById('searchCheckoutPhone').value = searchState.user?.phone || '';
  document.getElementById('searchCheckoutAddress').value = searchState.user?.address || '';
  closeSearchCart();
  document.getElementById('searchCheckoutModal').classList.add('open');
}

function closeSearchCheckout() { document.getElementById('searchCheckoutModal').classList.remove('open'); }

async function submitSearchCheckout(event) {
  event.preventDefault();
  try {
    const order = await searchApi('/api/orders', { method: 'POST', body: JSON.stringify({
      customerName: document.getElementById('searchCheckoutName').value,
      customerPhone: document.getElementById('searchCheckoutPhone').value,
      shippingAddress: document.getElementById('searchCheckoutAddress').value,
      paymentMethod: document.getElementById('searchCheckoutPayment').value,
      note: document.getElementById('searchCheckoutNote').value
    }) });
    closeSearchCheckout();
    searchState.cart = { items: [], totalItems: 0, totalAmount: 0 };
    renderSearchCart();
    searchToast(`Đặt hàng thành công! Mã đơn: ${order.orderCode}`, 'success');
  } catch (error) { searchToast(error.message, 'error'); }
}

function toggleSearchCompare(productId) {
  const index = searchState.compareIds.indexOf(productId);
  if (index >= 0) searchState.compareIds.splice(index, 1);
  else if (searchState.compareIds.length >= 4) return searchToast('Chỉ có thể so sánh tối đa 4 sản phẩm.', 'error');
  else searchState.compareIds.push(productId);
  localStorage.setItem('ptit_compare', JSON.stringify(searchState.compareIds));
  updateSearchCompareBadge();
  document.body.classList.remove('header-hidden');
  document.querySelectorAll(`[data-compare-id="${productId}"]`).forEach(button => {
    const selected = searchState.compareIds.includes(productId);
    button.textContent = selected ? 'Đã chọn' : 'So sánh';
    button.classList.toggle('btn-secondary', selected);
    button.classList.toggle('btn-outline', !selected);
  });
}

function closeSearchCompare() { document.getElementById('searchCompareModal').classList.remove('open'); }

async function openSearchCompare() {
  if (searchState.user?.role === 'Admin') return;
  const modal = document.getElementById('searchCompareModal');
  const body = document.getElementById('searchCompareBody');
  modal.classList.add('open');
  if (searchState.compareIds.length < 2) {
    body.innerHTML = `<div class="search-compare-empty"><strong>Chọn ít nhất 2 sản phẩm để so sánh.</strong><span>Nhấn nút “So sánh” trên thẻ sản phẩm. Có thể chọn tối đa 4 sản phẩm.</span></div>`;
    return;
  }
  body.innerHTML = '<p class="search-loading">Đang tải bảng so sánh…</p>';
  try {
    const products = await searchApi(`/api/products/compare?ids=${searchState.compareIds.join(',')}`);
    const fields = [...new Set(products.flatMap(product => (product.specs || []).map(spec => spec.fieldName)))].slice(0, 18);
    const row = (label, getValue) => `<tr><th>${label}</th>${products.map(product => `<td>${searchEscape(getValue(product) ?? '—')}</td>`).join('')}</tr>`;
    body.innerHTML = `<div class="search-compare-table-wrap"><table class="search-compare-table"><thead><tr><th>Sản phẩm</th>${products.map(product => `<th><div class="search-compare-product">${product.imageUrl ? `<img src="${searchEscape(product.imageUrl)}" alt="${searchEscape(product.name)}" />` : ''}<strong>${searchEscape(product.name)}</strong><button type="button" onclick="toggleSearchCompare(${product.id});openSearchCompare()">Bỏ chọn</button></div></th>`).join('')}</tr></thead><tbody>
      ${row('Giá bán', product => searchFmtVnd(product.price))}${row('Danh mục', product => product.categoryName)}${row('Thương hiệu', product => product.brandName)}${row('Điểm kỹ thuật', product => product.score)}${row('Hiệu năng / Giá', product => product.ppScore)}${row('Xếp hạng', product => product.rank ? `#${product.rank}` : '—')}
      ${fields.map(field => `<tr><th>${searchEscape(field)}</th>${products.map(product => { const spec = (product.specs || []).find(item => item.fieldName === field); return `<td>${searchEscape(spec?.value || '—')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  } catch (error) { body.innerHTML = `<p class="search-error">${searchEscape(error.message)}</p>`; }
}

document.getElementById('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  readSearchFilters();
  if (!searchState.search) { updateSearchSubmitState(); return; }
  loadSearchResults();
});
document.getElementById('searchInput').addEventListener('input', updateSearchSubmitState);
document.getElementById('searchInput').addEventListener('search', updateSearchSubmitState);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeSearchProductDetail();
    closeSearchCompare();
    closeSearchCheckout();
    closeSearchCart();
  }
});
initSearchPage();
