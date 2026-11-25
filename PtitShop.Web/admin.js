const adm = {
  token: localStorage.getItem('ptit_token') || null,
  user: JSON.parse(localStorage.getItem('ptit_user') || 'null'),
  categories: [],
  brands: [],
  prodPage: 1
};

function fmtVnd(v) { return Number(v || 0).toLocaleString('vi-VN') + ' ₫'; }
function esc(s) { return s ? String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m])) : ''; }
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

async function api(url, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (adm.token) headers['Authorization'] = `Bearer ${adm.token}`;
  const res = await fetch(url, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Lỗi ${res.status}`);
  return data;
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function checkAdminAuth() {
  if (adm.token && adm.user && adm.user.role === 'Admin') {
    document.getElementById('adminLoginGate').style.display = 'none';
    document.getElementById('adminApp').style.display = 'grid';
    initAdmin();
  } else {
    document.getElementById('adminLoginGate').style.display = 'flex';
    document.getElementById('adminApp').style.display = 'none';
  }
}

async function adminLogin(e) {
  e.preventDefault();
  try {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        usernameOrEmail: document.getElementById('admUser').value,
        password: document.getElementById('admPass').value
      })
    });
    if (res.user.role !== 'Admin') throw new Error('Tài khoản này không có quyền Admin.');
    adm.token = res.token;
    adm.user = res.user;
    localStorage.setItem('ptit_token', res.token);
    localStorage.setItem('ptit_user', JSON.stringify(res.user));
    toast('Đăng nhập quản trị thành công!', 'success');
    checkAdminAuth();
  } catch (err) { toast(err.message, 'error'); }
}

function adminLogout() {
  localStorage.removeItem('ptit_token');
  localStorage.removeItem('ptit_user');
  adm.token = null;
  adm.user = null;
  window.location.replace('/');
}

function switchSection(name, btn) {
  document.querySelectorAll('.admin-main section').forEach(s => s.style.display = 'none');
  document.getElementById(`sec-${name}`).style.display = 'block';
  document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  if (name === 'dashboard') loadDashboard();
  if (name === 'products') loadAdminProducts(1);
  if (name === 'categories') loadAdminCategories();
  if (name === 'brands') loadAdminBrands();
  if (name === 'orders') loadAdminOrders();
  if (name === 'users') loadAdminUsers();
}

async function initAdmin() {
  await Promise.all([loadMeta(), loadDashboard()]);
}

async function loadMeta() {
  [adm.categories, adm.brands] = await Promise.all([
    api('/api/categories?includeInactive=true'),
    api('/api/brands?includeInactive=true')
  ]);
  const catFilter = document.getElementById('admProdCat');
  catFilter.innerHTML = '<option value="">Tất cả danh mục</option>' +
    adm.categories.map(c => `<option value="${c.id}">${esc(c.name)} (${c.productCount})</option>`).join('');
}

async function loadDashboard() {
  try {
    const s = await api('/api/admin/stats');
    document.getElementById('statCards').innerHTML = `
      <div class="stat-card"><div class="title">Tổng sản phẩm</div><div class="value">${s.totalProducts.toLocaleString('vi-VN')}</div></div>
      <div class="stat-card"><div class="title">Danh mục / Thương hiệu</div><div class="value">${s.totalCategories} / ${s.totalBrands}</div></div>
      <div class="stat-card"><div class="title">Tổng đơn hàng (Chờ duyệt)</div><div class="value">${s.totalOrders} (${s.pendingOrders})</div></div>
      <div class="stat-card"><div class="title">Doanh thu ước tính</div><div class="value" style="color:var(--primary)">${fmtVnd(s.totalRevenue)}</div></div>
      <div class="stat-card"><div class="title">Tài khoản người dùng</div><div class="value">${s.totalUsers}</div></div>
    `;

    document.getElementById('catBreakdownTable').innerHTML =
      '<thead><tr><th>Danh mục</th><th>Số sản phẩm</th></tr></thead><tbody>' +
      s.categoryBreakdown.map(c => `<tr><td>${c.icon || '🏠'} ${esc(c.name)}</td><td><b>${c.productCount}</b></td></tr>`).join('') + '</tbody>';

    document.getElementById('topSellingTable').innerHTML =
      '<thead><tr><th>Sản phẩm</th><th>Giá</th><th>Đã bán</th></tr></thead><tbody>' +
      s.topSelling.map(p => `<tr><td>${esc(p.name)}</td><td>${fmtVnd(p.price)}</td><td><b>${p.soldUnits.toLocaleString('vi-VN')}</b></td></tr>`).join('') + '</tbody>';
  } catch (err) { toast(err.message, 'error'); }
}

async function loadAdminProducts(page = 1) {
  adm.prodPage = page;
  const q = document.getElementById('admProdSearch').value.trim();
  const cat = document.getElementById('admProdCat').value;
  const params = new URLSearchParams({ page, pageSize: 15, includeInactive: 'true', sortBy: 'newest' });
  if (q) params.set('search', q);
  if (cat) params.set('categoryId', cat);

  try {
    const res = await api(`/api/products?${params.toString()}`);
    document.getElementById('admProductsBody').innerHTML = res.items.map(p => `
      <tr>
        <td>#${p.id}</td>
        <td>
          <strong>${esc(p.name)}</strong>
          <div style="font-size:0.76rem;color:var(--text-muted)">${esc(p.sku)}</div>
        </td>
        <td>${esc(p.categoryName)}<br><small style="color:var(--text-muted)">${esc(p.brandName || '-')}</small></td>
        <td style="font-weight:700;color:var(--primary)">${fmtVnd(p.price)}</td>
        <td>
          <input type="number" value="${p.stockQuantity}" min="0" style="width:70px;padding:4px 6px;border:1px solid var(--border);border-radius:6px"
            onchange="quickUpdateStock(${p.id}, this.value)" />
        </td>
        <td>${p.score ? p.score.toFixed(1) + 'đ' : '-'} ${p.rank ? '(#' + p.rank + ')' : ''}</td>
        <td><span class="status-pill ${p.isActive ? 'status-Delivered' : 'status-Cancelled'}">${p.isActive ? 'Đang bán' : 'Ẩn'}</span></td>
        <td style="white-space:nowrap">
          <button class="btn btn-outline btn-sm" onclick="editProduct(${p.id})">Sửa</button>
          <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">Xóa</button>
        </td>
      </tr>`).join('');

    const pag = document.getElementById('admProdPagination');
    pag.innerHTML = `
      <button class="btn btn-outline btn-sm" ${page <= 1 ? 'disabled' : ''} onclick="loadAdminProducts(${page - 1})">← Trước</button>
      <span style="font-size:0.86rem">Trang ${res.page} / ${Math.max(1, res.totalPages)} (${res.totalCount} SP)</span>
      <button class="btn btn-outline btn-sm" ${page >= res.totalPages ? 'disabled' : ''} onclick="loadAdminProducts(${page + 1})">Sau →</button>`;
  } catch (err) { toast(err.message, 'error'); }
}

async function quickUpdateStock(id, stock) {
  try {
    await api(`/api/products/${id}/stock`, { method: 'PATCH', body: JSON.stringify({ stockQuantity: Number(stock) }) });
    toast('Đã cập nhật tồn kho!', 'success');
  } catch (err) { toast(err.message, 'error'); }
}

function addSpecRow(field = '', value = '', section = 'Thông số kỹ thuật') {
  const div = document.createElement('div');
  div.style.cssText = 'display:grid;grid-template-columns:1fr 1fr auto;gap:6px;margin-bottom:6px';
  div.innerHTML = `
    <input class="form-control spec-field" placeholder="Tên thông số (VD: Công suất)" value="${esc(field)}" />
    <input class="form-control spec-val" placeholder="Giá trị (VD: 2200 W)" value="${esc(value)}" data-sec="${esc(section)}" />
    <button type="button" class="btn btn-outline btn-sm" onclick="this.parentElement.remove()">✕</button>`;
  document.getElementById('specRows').appendChild(div);
}

function populateSelects() {
  document.getElementById('pCategory').innerHTML = adm.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  document.getElementById('pBrand').innerHTML = '<option value="">-- Không chọn --</option>' +
    adm.brands.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
}

function openProductModal() {
  populateSelects();
  document.getElementById('prodModalTitle').textContent = 'Thêm sản phẩm mới';
  document.getElementById('pId').value = '';
  document.getElementById('pName').value = '';
  document.getElementById('pSku').value = '';
  document.getElementById('pSku').disabled = false;
  document.getElementById('pPrice').value = '';
  document.getElementById('pOriginalPrice').value = '';
  document.getElementById('pStock').value = '50';
  document.getElementById('pScore').value = '';
  document.getElementById('pImage').value = '';
  document.getElementById('pDesc').value = '';
  document.getElementById('pActive').value = 'true';
  document.getElementById('pFeatured').value = 'false';
  document.getElementById('specRows').innerHTML = '';
  addSpecRow();
  openModal('prodModal');
}

async function editProduct(id) {
  populateSelects();
  try {
    const p = await api(`/api/products/${id}`);
    document.getElementById('prodModalTitle').textContent = `Chỉnh sửa sản phẩm #${p.id}`;
    document.getElementById('pId').value = p.id;
    document.getElementById('pName').value = p.name;
    document.getElementById('pSku').value = p.sku;
    document.getElementById('pSku').disabled = true;
    document.getElementById('pCategory').value = p.categoryId;
    document.getElementById('pBrand').value = p.brandId || '';
    document.getElementById('pPrice').value = p.price;
    document.getElementById('pOriginalPrice').value = p.originalPrice || '';
    document.getElementById('pStock').value = p.stockQuantity;
    document.getElementById('pScore').value = p.score || '';
    document.getElementById('pImage').value = p.imageUrl || '';
    document.getElementById('pDesc').value = p.description || '';
    document.getElementById('pActive').value = String(p.isActive);
    document.getElementById('pFeatured').value = String(p.isFeatured);

    document.getElementById('specRows').innerHTML = '';
    (p.specs || []).forEach(s => addSpecRow(s.fieldName, s.value, s.sectionName));
    openModal('prodModal');
  } catch (err) { toast(err.message, 'error'); }
}

async function saveProduct(e) {
  e.preventDefault();
  const id = document.getElementById('pId').value;
  const specs = [];
  document.querySelectorAll('#specRows > div').forEach(row => {
    const f = row.querySelector('.spec-field').value.trim();
    const v = row.querySelector('.spec-val').value.trim();
    const sec = row.querySelector('.spec-val').dataset.sec || 'Thông số kỹ thuật';
    if (f && v) specs.push({ sectionName: sec, fieldName: f, value: v });
  });

  const payload = {
    name: document.getElementById('pName').value,
    sku: document.getElementById('pSku').value || null,
    categoryId: Number(document.getElementById('pCategory').value),
    brandId: document.getElementById('pBrand').value ? Number(document.getElementById('pBrand').value) : null,
    price: Number(document.getElementById('pPrice').value),
    originalPrice: document.getElementById('pOriginalPrice').value ? Number(document.getElementById('pOriginalPrice').value) : null,
    stockQuantity: Number(document.getElementById('pStock').value),
    score: document.getElementById('pScore').value ? Number(document.getElementById('pScore').value) : null,
    imageUrl: document.getElementById('pImage').value || null,
    description: document.getElementById('pDesc').value || null,
    isActive: document.getElementById('pActive').value === 'true',
    isFeatured: document.getElementById('pFeatured').value === 'true',
    specs
  };

  try {
    if (id) {
      await api(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      toast('Cập nhật sản phẩm thành công!', 'success');
    } else {
      await api('/api/products', { method: 'POST', body: JSON.stringify(payload) });
      toast('Tạo sản phẩm mới thành công!', 'success');
    }
    closeModal('prodModal');
    loadAdminProducts(adm.prodPage);
  } catch (err) { toast(err.message, 'error'); }
}

async function deleteProduct(id) {
  if (!confirm('Bạn có chắc muốn xóa sản phẩm này?')) return;
  try {
    const res = await api(`/api/products/${id}`, { method: 'DELETE' });
    toast(res.message, 'success');
    loadAdminProducts(adm.prodPage);
  } catch (err) { toast(err.message, 'error'); }
}

async function syncJsonProducts() {
  try {
    toast('Đang đồng bộ từ file JSON...');
    const res = await api('/api/products/import-json', { method: 'POST' });
    toast(res.message, 'success');
    await loadMeta();
    loadAdminProducts(1);
  } catch (err) { toast(err.message, 'error'); }
}

async function loadAdminCategories() {
  await loadMeta();
  document.getElementById('admCategoriesBody').innerHTML = adm.categories.map(c => `
    <tr>
      <td>#${c.id}</td>
      <td style="font-size:1.3rem">${c.icon || '🏠'}</td>
      <td><b>${esc(c.name)}</b></td>
      <td><code>${esc(c.slug)}</code></td>
      <td>${c.productCount}</td>
      <td>${c.isActive ? 'Hiển thị' : 'Ẩn'}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="editCategory(${c.id}, '${esc(c.name)}', '${esc(c.icon || '')}', '${esc(c.description || '')}')">Sửa</button>
        <button class="btn btn-danger btn-sm" onclick="deleteCategory(${c.id})">Xóa</button>
      </td>
    </tr>`).join('');
}

function openCategoryModal() {
  document.getElementById('catModalTitle').textContent = 'Thêm danh mục';
  document.getElementById('cId').value = '';
  document.getElementById('cName').value = '';
  document.getElementById('cIcon').value = '';
  document.getElementById('cDesc').value = '';
  openModal('catModal');
}

function editCategory(id, name, icon, desc) {
  document.getElementById('catModalTitle').textContent = 'Sửa danh mục';
  document.getElementById('cId').value = id;
  document.getElementById('cName').value = name;
  document.getElementById('cIcon').value = icon;
  document.getElementById('cDesc').value = desc;
  openModal('catModal');
}

async function saveCategory(e) {
  e.preventDefault();
  const id = document.getElementById('cId').value;
  const payload = {
    name: document.getElementById('cName').value,
    icon: document.getElementById('cIcon').value,
    description: document.getElementById('cDesc').value,
    isActive: true
  };
  try {
    await api(id ? `/api/categories/${id}` : '/api/categories', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    closeModal('catModal');
    toast('Đã lưu danh mục!', 'success');
    loadAdminCategories();
  } catch (err) { toast(err.message, 'error'); }
}

async function deleteCategory(id) {
  if (!confirm('Xóa danh mục này?')) return;
  try {
    await api(`/api/categories/${id}`, { method: 'DELETE' });
    toast('Đã xóa danh mục!', 'success');
    loadAdminCategories();
  } catch (err) { toast(err.message, 'error'); }
}

async function loadAdminBrands() {
  await loadMeta();
  document.getElementById('admBrandsBody').innerHTML = adm.brands.map(b => `
    <tr>
      <td>#${b.id}</td>
      <td><b>${esc(b.name)}</b></td>
      <td><code>${esc(b.slug)}</code></td>
      <td>${b.productCount}</td>
      <td><button class="btn btn-danger btn-sm" onclick="deleteBrand(${b.id})">Xóa</button></td>
    </tr>`).join('');
}

function openBrandModal() {
  document.getElementById('bName').value = '';
  document.getElementById('bDesc').value = '';
  openModal('brandModal');
}

async function saveBrand(e) {
  e.preventDefault();
  try {
    await api('/api/brands', {
      method: 'POST',
      body: JSON.stringify({ name: document.getElementById('bName').value, description: document.getElementById('bDesc').value, isActive: true })
    });
    closeModal('brandModal');
    toast('Đã thêm thương hiệu!', 'success');
    loadAdminBrands();
  } catch (err) { toast(err.message, 'error'); }
}

async function deleteBrand(id) {
  if (!confirm('Xóa thương hiệu này?')) return;
  try {
    await api(`/api/brands/${id}`, { method: 'DELETE' });
    toast('Đã xóa thương hiệu!', 'success');
    loadAdminBrands();
  } catch (err) { toast(err.message, 'error'); }
}

async function loadAdminOrders() {
  try {
    const orders = await api('/api/orders');
    document.getElementById('admOrdersBody').innerHTML = orders.length ? orders.map(o => `
      <tr>
        <td><b>${esc(o.orderCode)}</b><br><small>${new Date(o.createdAt).toLocaleString('vi-VN')}</small></td>
        <td>${esc(o.customerName)}<br><small>${esc(o.customerPhone)} • ${esc(o.shippingAddress)}</small></td>
        <td>${o.items.map(i => `<div>${esc(i.productName)} × ${i.quantity}</div>`).join('')}</td>
        <td style="font-weight:700;color:var(--primary)">${fmtVnd(o.totalAmount)}</td>
        <td><span class="status-pill status-${o.status}">${o.status}</span></td>
        <td>
          <select class="form-control" style="width:140px;padding:5px" onchange="updateOrderStatus(${o.id}, this.value)">
            ${['Pending','Confirmed','Shipping','Delivered','Cancelled'].map(st => `<option value="${st}" ${o.status===st?'selected':''}>${st}</option>`).join('')}
          </select>
        </td>
      </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">Chưa có đơn hàng nào.</td></tr>';
  } catch (err) { toast(err.message, 'error'); }
}

async function updateOrderStatus(id, status) {
  try {
    await api(`/api/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast('Cập nhật trạng thái đơn hàng thành công!', 'success');
    loadAdminOrders();
  } catch (err) { toast(err.message, 'error'); }
}

async function loadAdminUsers() {
  try {
    const users = await api('/api/admin/users');
    document.getElementById('admUsersBody').innerHTML = users.map(u => `
      <tr>
        <td>#${u.id}</td>
        <td><b>${esc(u.username)}</b></td>
        <td>${esc(u.fullName)}</td>
        <td>${esc(u.email)}</td>
        <td><span class="status-pill ${u.role === 'Admin' ? 'status-Confirmed' : 'status-Delivered'}">${u.role}</span></td>
        <td>${u.isActive ? 'Hoạt động' : 'Đã khóa'}</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="toggleUserRole(${u.id}, '${u.role === 'Admin' ? 'Customer' : 'Admin'}', ${u.isActive})">
            Đổi sang ${u.role === 'Admin' ? 'Customer' : 'Admin'}
          </button>
        </td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

async function toggleUserRole(id, newRole, isActive) {
  try {
    await api(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role: newRole, isActive }) });
    toast('Đã cập nhật quyền người dùng!', 'success');
    loadAdminUsers();
  } catch (err) { toast(err.message, 'error'); }
}

checkAdminAuth();
