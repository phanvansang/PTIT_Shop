const state = window.PtitShopModels.store;

function fmtVnd(amount) {
  if (!amount && amount !== 0) return 'Liên hệ';
  return Number(amount).toLocaleString('vi-VN') + ' ₫';
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, s => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[s]));
}

function showToast(msg, type = '') {
  window.PtitShopViews.showToast(msg, type);
}

function showCartAddedToast(productName, onViewCart) {
  window.PtitShopViews.showCartAddedToast(productName, onViewCart);
}

async function apiFetch(url, options = {}) {
  return window.PtitShopServices.request(url, options, state.token);
}

function updateAuthUI() {
  window.PtitShopViews.store.updateAuth(state, escapeHtml);
}

function toggleAccountMenu() {
  const dropdown = document.getElementById('accountDropdown');
  const trigger = document.getElementById('accountMenuTrigger');
  dropdown.hidden = !dropdown.hidden;
  trigger.setAttribute('aria-expanded', String(!dropdown.hidden));
}

function closeAccountMenu() {
  document.getElementById('accountDropdown').hidden = true;
  document.getElementById('accountMenuTrigger').setAttribute('aria-expanded', 'false');
}

function logout() {
  closeAccountMenu();
  state.token = null;
  state.user = null;
  state.cart = { items: [], totalItems: 0, totalAmount: 0 };
  localStorage.removeItem('ptit_token');
  localStorage.removeItem('ptit_user');
  updateAuthUI();
  updateCartBadge();
  showToast('Đã đăng xuất.');
}

async function loadInitialData() {
  try {
    const [categories, brands] = await Promise.all([
      apiFetch('/api/categories'),
      apiFetch('/api/brands')
    ]);

    document.getElementById('heroTotalCategories').textContent = categories.length;
    document.getElementById('heroTotalBrands').textContent = brands.length;

    const strip = document.getElementById('categoryStrip');
    strip.innerHTML = `<button type="button" class="cat-pill active" data-cat="" onclick="selectCategory(null, this)"><span class="cat-mark" aria-hidden="true"></span>Tất cả</button>` +
      categories.map(c =>
        `<button type="button" class="cat-pill" data-cat="${c.id}" onclick="selectCategory(${c.id}, this)"><span class="cat-mark" aria-hidden="true"></span>${escapeHtml(c.name)} <span class="cnt">(${c.productCount})</span></button>`
      ).join('');

    const brandSel = document.getElementById('brandFilter');
    brandSel.innerHTML = '<option value="">Tất cả thương hiệu</option>' +
      brands.map(b => `<option value="${b.id}">${escapeHtml(b.name)} (${b.productCount})</option>`).join('');

    await loadProducts();
    await Promise.all([loadDealShelf(), loadTopRankedShelf()]);
    if (state.token && state.user?.role === 'Customer') await loadCart();
    handleStorefrontReturnParams();
  } catch (err) {
    showToast('Không thể tải dữ liệu: ' + err.message, 'error');
  }
}

async function loadTopRankedShelf() {
  try {
    const products = await apiFetch('/api/products/top-ranked?limit=4');
    if (!products.length) return;
    document.getElementById('topRankedGrid').innerHTML = products.map((p, index) => `
      <article class="top-ranked-card">
        <button class="top-ranked-image" type="button" onclick="openProductDetail(${p.id})" aria-label="Xem ${escapeHtml(p.name)}">
          ${p.imageUrl ? `<img loading="lazy" src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" />` : '<span>Chưa có ảnh</span>'}
          <span class="top-ranked-number">0${index + 1}</span>
        </button>
        <div class="top-ranked-info"><span>${escapeHtml(p.categoryName)} · ${escapeHtml(p.brandName || 'Đồ gia dụng')}</span>
          <button type="button" onclick="openProductDetail(${p.id})">${escapeHtml(p.name)}</button>
          <b>${fmtVnd(p.price)}</b><small>${p.score != null ? `Điểm kỹ thuật ${p.score.toFixed(1)}` : 'Xếp hạng sản phẩm'}</small>
        </div>
      </article>`).join('');
    document.getElementById('topRankedSection').hidden = false;
  } catch (err) { console.warn('Không tải được bảng xếp hạng:', err); }
}

async function loadDealShelf() {
  const section = document.getElementById('dealSection');
  const grid = document.getElementById('dealGrid');
  try {
    const res = await apiFetch('/api/products?page=1&pageSize=100&sortBy=sold');
    const deals = (res.items || [])
      .filter(p => p.originalPrice && p.price > 0 && p.originalPrice > p.price)
      .sort((a, b) => (b.originalPrice - b.price) / b.originalPrice - (a.originalPrice - a.price) / a.originalPrice)
      .slice(0, 4);
    if (!deals.length) return;
    grid.innerHTML = deals.map(p => {
      const percent = Math.round((p.originalPrice - p.price) / p.originalPrice * 100);
      return `<article class="deal-card">
        <button class="deal-image" type="button" onclick="openProductDetail(${p.id})" aria-label="Xem ${escapeHtml(p.name)}">
          ${p.imageUrl ? `<img loading="lazy" src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><span class="product-placeholder" hidden>Không tải được ảnh</span>` : '<span class="product-placeholder">Hình ảnh đang cập nhật</span>'}
          <span class="discount-badge">-${percent}%</span>
        </button>
        <div class="deal-card-body"><span class="deal-brand">${escapeHtml(p.brandName || p.categoryName)}</span>
          <button type="button" class="deal-title" onclick="openProductDetail(${p.id})">${escapeHtml(p.name)}</button>
          <div class="deal-prices"><b>${fmtVnd(p.price)}</b><del>${fmtVnd(p.originalPrice)}</del></div>
          <button class="btn btn-primary btn-sm" type="button" onclick="addToCart(${p.id})">Thêm vào giỏ</button>
        </div>
      </article>`;
    }).join('');
    section.hidden = false;
  } catch (err) {
    console.warn('Không tải được danh sách ưu đãi:', err);
  }
}

function selectCategory(catId, btn) {
  state.categoryId = catId;
  document.querySelectorAll('.cat-pill').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');
  applyFilters(1);
}

function applyFilters(page = 1) {
  state.page = page;
  state.brandId = document.getElementById('brandFilter').value;
  state.retailer = document.getElementById('retailerFilter').value.trim();
  state.minPrice = document.getElementById('minPrice').value;
  state.maxPrice = document.getElementById('maxPrice').value;
  state.sortBy = document.getElementById('sortBy').value;
  state.featuredOnly = document.getElementById('featuredOnly').checked;
  state.search = document.getElementById('searchInput').value.trim();
  return loadProducts();
}

function resetFilters() {
  state.categoryId = null;
  state.brandId = '';
  state.retailer = '';
  state.search = '';
  state.minPrice = '';
  state.maxPrice = '';
  state.sortBy = 'rank';
  document.getElementById('searchInput').value = '';
  document.getElementById('brandFilter').value = '';
  document.getElementById('retailerFilter').value = '';
  document.getElementById('minPrice').value = '';
  document.getElementById('maxPrice').value = '';
  document.getElementById('sortBy').value = 'rank';
  document.getElementById('featuredOnly').checked = false;
  state.featuredOnly = false;
  document.querySelectorAll('.cat-pill').forEach((el, idx) => el.classList.toggle('active', idx === 0));
  updateStoreSearchSubmit();
  loadProducts(1);
}

async function loadProducts(pageOverride) {
  if (pageOverride) state.page = pageOverride;
  const params = new URLSearchParams({
    page: state.page,
    pageSize: state.pageSize,
    sortBy: state.sortBy
  });
  if (state.search) params.set('search', state.search);
  if (state.categoryId) params.set('categoryId', state.categoryId);
  if (state.brandId) params.set('brandId', state.brandId);
  if (state.retailer) params.set('retailer', state.retailer);
  if (state.minPrice) params.set('minPrice', state.minPrice);
  if (state.maxPrice) params.set('maxPrice', state.maxPrice);
  if (state.featuredOnly) params.set('featuredOnly', 'true');

  const grid = document.getElementById('productGrid');
  grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-muted)">Đang tải sản phẩm...</div>';

  try {
    const res = await apiFetch(`/api/products?${params.toString()}`);
    window.PtitShopViews.store.renderProducts(res, state, fmtVnd, escapeHtml);
  } catch (err) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--danger);padding:32px">${escapeHtml(err.message)}</div>`;
  }
}

function renderPagination(current, total) {
  window.PtitShopViews.store.renderPagination(current, total);
}

async function openProductDetail(id) {
  openModal('detailModal');
  const view = window.PtitShopViews.store;
  view.setProductDetailMessage('', escapeHtml);
  try {
    const p = await apiFetch(`/api/products/${id}`);
    const inCompare = state.compareIds.includes(p.id);

    const groupedSpecs = {};
    (p.specs || []).forEach(s => {
      if (!groupedSpecs[s.sectionName]) groupedSpecs[s.sectionName] = [];
      groupedSpecs[s.sectionName].push(s);
    });

    view.renderProductDetail(p, groupedSpecs, inCompare, fmtVnd, escapeHtml);
  } catch (err) {
    view.setProductDetailMessage(err.message, escapeHtml);
  }
}

async function submitReview(e, productId) {
  e.preventDefault();
  if (!state.token) { openAuthModal(); return showToast('Vui lòng đăng nhập để đánh giá.', 'error'); }
  try {
    await apiFetch(`/api/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({
        rating: Number(document.getElementById('reviewRating').value),
        comment: document.getElementById('reviewComment').value
      })
    });
    showToast('Cảm ơn bạn đã đánh giá!', 'success');
    openProductDetail(productId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function toggleCompare(id) {
  const idx = state.compareIds.indexOf(id);
  if (idx >= 0) {
    state.compareIds.splice(idx, 1);
    showToast('Đã bỏ khỏi danh sách so sánh.');
  } else {
    if (state.compareIds.length >= 4) return showToast('Chỉ so sánh tối đa 4 sản phẩm.', 'error');
    state.compareIds.push(id);
    showToast('Đã thêm vào danh sách so sánh.', 'success');
  }
  localStorage.setItem('ptit_compare', JSON.stringify(state.compareIds));
  document.getElementById('compareCount').textContent = state.compareIds.length;
  const selected = state.compareIds.includes(id);
  document.querySelectorAll(`[data-compare-id="${id}"]`).forEach(button => {
    const isDetailButton = button.classList.contains('compare-detail-toggle');
    button.classList.toggle('btn-secondary', selected);
    button.classList.toggle('btn-outline', !selected);
    button.textContent = selected
      ? (isDetailButton ? '✓ Đã chọn' : 'Đã chọn')
      : (isDetailButton ? '⚖️ Thêm so sánh' : 'So sánh');
  });
  revealHeaderAfterShoppingAction();
}

async function openCompareModal() {
  openModal('compareModal');
  const body = document.getElementById('compareBody');
  if (state.compareIds.length === 0) {
    body.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:24px">Chưa chọn sản phẩm nào để so sánh. Hãy bấm nút "⚖️ So sánh" trên thẻ sản phẩm.</p>';
    return;
  }
  body.innerHTML = '<p style="text-align:center;padding:24px">Đang tải dữ liệu so sánh...</p>';
  try {
    const products = await apiFetch(`/api/products/compare?ids=${state.compareIds.join(',')}`);
    const allFields = [...new Set(products.flatMap(p => (p.specs || []).map(s => s.fieldName)))];

    body.innerHTML = `
      <div style="margin-bottom:12px;text-align:right">
        <button class="btn btn-outline btn-sm" onclick="state.compareIds=[];localStorage.setItem('ptit_compare','[]');document.getElementById('compareCount').textContent='0';openCompareModal();loadProducts();">Xóa tất cả</button>
      </div>
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tiêu chí</th>
              ${products.map(p => `<th>${escapeHtml(p.name)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            <tr><td><b>Giá bán</b></td>${products.map(p => `<td style="color:var(--primary);font-weight:800">${fmtVnd(p.price)}</td>`).join('')}</tr>
            <tr><td><b>Danh mục</b></td>${products.map(p => `<td>${escapeHtml(p.categoryName)}</td>`).join('')}</tr>
            <tr><td><b>Thương hiệu</b></td>${products.map(p => `<td>${escapeHtml(p.brandName || '-')}</td>`).join('')}</tr>
            <tr><td><b>Điểm kỹ thuật</b></td>${products.map(p => `<td><b>${p.score ?? '-'}</b></td>`).join('')}</tr>
            <tr><td><b>P/P (Điểm/Triệu)</b></td>${products.map(p => `<td><b>${p.ppScore ?? '-'}</b></td>`).join('')}</tr>
            <tr><td><b>Xếp hạng</b></td>${products.map(p => `<td>${p.rank ? '#' + p.rank : '-'}</td>`).join('')}</tr>
            ${allFields.slice(0, 12).map(f => `
              <tr>
                <td><b>${escapeHtml(f)}</b></td>
                ${products.map(p => {
                  const sp = (p.specs || []).find(s => s.fieldName === f);
                  return `<td>${escapeHtml(sp ? sp.value : '-')}</td>`;
                }).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    body.innerHTML = `<p style="color:var(--danger)">${escapeHtml(err.message)}</p>`;
  }
}

async function loadCart() {
  if (!state.token) return;
  try {
    state.cart = await apiFetch('/api/cart');
    updateCartBadge();
    renderCartDrawer();
  } catch (err) { /* ignore */ }
}

function updateCartBadge(animate = false) {
  window.PtitShopViews.store.updateCartBadge(state.cart, animate);
}

async function addToCart(productId) {
  if (!state.token) {
    openAuthModal();
    return showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.', 'error');
  }
  try {
    state.cart = await apiFetch('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity: 1 })
    });
    updateCartBadge(true);
    revealHeaderAfterShoppingAction();
    const addedItem = state.cart.items?.find(item => Number(item.productId) === Number(productId));
    showCartAddedToast(addedItem?.productName, openCart);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openCart() {
  if (!state.token) { openAuthModal(); return showToast('Vui lòng đăng nhập để xem giỏ hàng.', 'error'); }
  loadCart();
  document.getElementById('cartDrawer').classList.add('open');
}

function closeCart() {
  document.getElementById('cartDrawer').classList.remove('open');
}

function renderCartDrawer() {
  window.PtitShopViews.store.renderCart(state.cart, fmtVnd, escapeHtml);
}

async function changeCartQty(itemId, qty) {
  if (qty <= 0) return removeCartItem(itemId);
  try {
    state.cart = await apiFetch(`/api/cart/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ quantity: qty }) });
    updateCartBadge();
    renderCartDrawer();
  } catch (err) { showToast(err.message, 'error'); }
}

async function removeCartItem(itemId) {
  try {
    state.cart = await apiFetch(`/api/cart/items/${itemId}`, { method: 'DELETE' });
    updateCartBadge();
    renderCartDrawer();
  } catch (err) { showToast(err.message, 'error'); }
}

async function clearCart() {
  if (!state.cart.items?.length) return;
  if (!confirm('Bạn muốn xóa tất cả sản phẩm khỏi giỏ hàng?')) return;
  try {
    await apiFetch('/api/cart', { method: 'DELETE' });
    state.cart = { items: [], totalItems: 0, totalAmount: 0 };
    updateCartBadge();
    renderCartDrawer();
    showToast('Đã xóa toàn bộ giỏ hàng.');
  } catch (err) { showToast(err.message, 'error'); }
}

function openCheckoutModal() {
  if (!state.cart.items || state.cart.items.length === 0) return showToast('Giỏ hàng đang trống.', 'error');
  closeCart();
  document.getElementById('chkName').value = state.user?.fullName || '';
  document.getElementById('chkPhone').value = state.user?.phone || '';
  document.getElementById('chkAddress').value = state.user?.address || '';
  openModal('checkoutModal');
}

async function handleCheckout(e) {
  e.preventDefault();
  try {
    const order = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: document.getElementById('chkName').value,
        customerPhone: document.getElementById('chkPhone').value,
        shippingAddress: document.getElementById('chkAddress').value,
        paymentMethod: document.getElementById('chkPayment').value,
        note: document.getElementById('chkNote').value
      })
    });
    closeModal('checkoutModal');
    state.cart = { items: [], totalItems: 0, totalAmount: 0 };
    updateCartBadge();
    showToast(`Đặt hàng thành công! Mã đơn: ${order.orderCode}`, 'success');
    openMyOrders();
  } catch (err) { showToast(err.message, 'error'); }
}

async function openMyOrders() {
  openModal('ordersModal');
  const body = document.getElementById('ordersBody');
  body.innerHTML = '<p style="text-align:center;padding:24px">Đang tải đơn hàng...</p>';
  try {
    const orders = await apiFetch('/api/orders/my');
    if (orders.length === 0) {
      body.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:30px">Bạn chưa có đơn hàng nào.</p>';
      return;
    }
    body.innerHTML = orders.map(o => `
      <div class="card" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <strong>Mã đơn: ${escapeHtml(o.orderCode)}</strong>
          <span class="status-pill status-${o.status}">${o.status}</span>
        </div>
        <div style="font-size:0.84rem;color:var(--text-muted);margin-bottom:8px">
          Ngày đặt: ${new Date(o.createdAt).toLocaleString('vi-VN')} • Thanh toán: ${escapeHtml(o.paymentMethod)}
        </div>
        <div id="order-detail-${o.id}" class="order-detail-content" hidden></div>
        <button class="btn btn-outline btn-sm" onclick="loadOrderDetail(${o.id})">Xem chi tiết đơn</button>
        <div style="text-align:right;margin-top:8px;padding-top:8px;border-top:1px solid var(--border);font-weight:800;color:var(--primary)">
          Tổng: ${fmtVnd(o.totalAmount)}
        </div>
      </div>`).join('');
  } catch (err) { body.innerHTML = `<p style="color:var(--danger)">${escapeHtml(err.message)}</p>`; }
}

async function loadOrderDetail(orderId) {
  const target = document.getElementById(`order-detail-${orderId}`);
  target.hidden = false;
  target.innerHTML = '<p>Đang tải chi tiết…</p>';
  try {
    const o = await apiFetch(`/api/orders/${orderId}`);
    target.innerHTML = `
      <div class="order-detail-meta"><span><b>Người nhận:</b> ${escapeHtml(o.customerName)} · ${escapeHtml(o.customerPhone)}</span>
        <span><b>Địa chỉ:</b> ${escapeHtml(o.shippingAddress)}</span>
        <span><b>Thanh toán:</b> ${escapeHtml(o.paymentMethod)}</span>
        ${o.note ? `<span><b>Ghi chú:</b> ${escapeHtml(o.note)}</span>` : ''}</div>
      ${o.items.map(i => `<div class="order-detail-item"><span>${escapeHtml(i.productName)} × ${i.quantity}<small>SKU ${escapeHtml(i.productSku)}</small></span><b>${fmtVnd(i.subtotal)}</b></div>`).join('')}`;
  } catch (err) { target.innerHTML = `<p class="order-detail-error">${escapeHtml(err.message)}</p>`; }
}

function openModal(id) { window.PtitShopViews.openModal(id); }
function closeModal(id) { window.PtitShopViews.closeModal(id); }

async function openProfile() {
  openModal('profileModal');
  try {
    const user = await apiFetch('/api/auth/me');
    state.user = user;
    localStorage.setItem('ptit_user', JSON.stringify(user));
    updateAuthUI();
    document.getElementById('profileFullName').value = user.fullName || '';
    document.getElementById('profilePhone').value = user.phone || '';
    document.getElementById('profileAddress').value = user.address || '';
  } catch (err) { showToast(err.message, 'error'); }
}

async function saveProfile(e) {
  e.preventDefault();
  try {
    const user = await apiFetch('/api/auth/profile', { method: 'PUT', body: JSON.stringify({
      fullName: document.getElementById('profileFullName').value.trim(),
      phone: document.getElementById('profilePhone').value.trim() || null,
      address: document.getElementById('profileAddress').value.trim() || null
    }) });
    state.user = user;
    localStorage.setItem('ptit_user', JSON.stringify(user));
    updateAuthUI();
    showToast('Đã cập nhật thông tin tài khoản.', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

async function changePassword(e) {
  e.preventDefault();
  try {
    await apiFetch('/api/auth/change-password', { method: 'PUT', body: JSON.stringify({
      currentPassword: document.getElementById('currentPassword').value,
      newPassword: document.getElementById('newPassword').value
    }) });
    e.target.reset();
    showToast('Đổi mật khẩu thành công.', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

function openAuthModal() { openModal('authModal'); }
function switchAuthTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('tabLogin').className = tab === 'login' ? 'btn btn-primary' : 'btn btn-outline';
  document.getElementById('tabRegister').className = tab === 'register' ? 'btn btn-primary' : 'btn btn-outline';
}
async function handleLogin(e) {
  e.preventDefault();
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        usernameOrEmail: document.getElementById('loginUser').value,
        password: document.getElementById('loginPass').value
      })
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('ptit_token', res.token);
    localStorage.setItem('ptit_user', JSON.stringify(res.user));
    if (res.user.role === 'Admin') {
      window.location.replace('/admin.html');
      return;
    }
    closeModal('authModal');
    updateAuthUI();
    await loadCart();
    showToast(`Chào mừng ${res.user.fullName}!`, 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

async function handleRegister(e) {
  e.preventDefault();
  try {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: document.getElementById('regFullName').value,
        username: document.getElementById('regUsername').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
        phone: document.getElementById('regPhone').value
      })
    });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('ptit_token', res.token);
    localStorage.setItem('ptit_user', JSON.stringify(res.user));
    closeModal('authModal');
    updateAuthUI();
    await loadCart();
    showToast('Đăng ký thành công!', 'success');
  } catch (err) { showToast(err.message, 'error'); }
}

const storeSearchInput = document.getElementById('searchInput');
const storeSearchSubmit = document.getElementById('searchSubmitButton');
function updateStoreSearchSubmit() {
  const canSearch = Boolean(storeSearchInput.value.trim());
  storeSearchSubmit.disabled = !canSearch;
  storeSearchSubmit.setAttribute('aria-disabled', String(!canSearch));
}
storeSearchInput.addEventListener('input', updateStoreSearchSubmit);
storeSearchInput.addEventListener('search', updateStoreSearchSubmit);
updateStoreSearchSubmit();

document.getElementById('searchForm').addEventListener('submit', async e => {
  e.preventDefault();
  const query = storeSearchInput.value.trim();
  if (!query) return;
  window.location.href = `/search.html?q=${encodeURIComponent(query)}`;
});

function handleStorefrontReturnParams() {
  const params = new URLSearchParams(window.location.search);
  const productId = Number(params.get('productId')) || 0;
  const openAuth = params.has('auth');
  const openCartDrawer = params.has('cart');
  const openCompare = params.has('compare');
  if (!productId && !openAuth && !openCartDrawer && !openCompare) return;
  window.history.replaceState(null, '', window.location.pathname);
  if (openAuth) openAuthModal();
  else if (openCartDrawer) openCart();
  else if (openCompare) openCompareModal();
  else if (productId) openProductDetail(productId);
}

document.addEventListener('click', e => {
  const menu = document.getElementById('accountMenu');
  if (!menu.contains(e.target)) closeAccountMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAccountMenu();
});

let lastHeaderScrollY = window.scrollY;
let headerScrollDirection = 0;
let headerScrollDistance = 0;
function revealHeaderAfterShoppingAction() {
  document.body.classList.remove('header-hidden');
  lastHeaderScrollY = Math.max(0, window.scrollY);
  headerScrollDirection = 0;
  headerScrollDistance = 0;
}

window.addEventListener('scroll', () => {
  const currentY = Math.max(0, window.scrollY);
  const delta = currentY - lastHeaderScrollY;
  lastHeaderScrollY = currentY;
  if (currentY <= 80) {
    document.body.classList.remove('header-hidden');
    headerScrollDistance = 0;
    headerScrollDirection = 0;
    return;
  }
  if (Math.abs(delta) < 1) return;
  const direction = Math.sign(delta);
  if (direction !== headerScrollDirection) {
    headerScrollDirection = direction;
    headerScrollDistance = 0;
  }
  headerScrollDistance += Math.abs(delta);
  if (headerScrollDistance >= 8) {
    document.body.classList.toggle('header-hidden', direction > 0);
    headerScrollDistance = 0;
  }
}, { passive: true });

updateAuthUI();
loadInitialData();
