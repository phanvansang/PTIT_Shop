window.PtitShopViews = window.PtitShopViews || {};
window.PtitShopViews.store = {
  renderProducts(result, state, fmtVnd, escapeHtml) {
    const grid = document.getElementById('productGrid');
    if (!state.categoryId && !state.search && !state.brandId && !state.retailer && !state.minPrice && !state.maxPrice && !state.featuredOnly) {
      document.getElementById('heroTotalProducts').textContent = result.totalCount.toLocaleString('vi-VN');
    }
    document.getElementById('resultSummary').textContent = `Hiển thị ${result.items.length} / ${result.totalCount.toLocaleString('vi-VN')} sản phẩm`;
    if (!result.items.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--text-muted)">Không tìm thấy sản phẩm nào phù hợp.</div>';
      document.getElementById('pagination').innerHTML = '';
      return;
    }
    grid.innerHTML = result.items.map(product => {
      const inCompare = state.compareIds.includes(product.id);
      const discountPercent = product.originalPrice > product.price
        ? Math.round((product.originalPrice - product.price) / product.originalPrice * 100) : 0;
      return `<article class="product-card">
        <button type="button" class="product-thumb" onclick="openProductDetail(${product.id})" aria-label="Xem chi tiết ${escapeHtml(product.name)}">
          ${product.imageUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><span class="product-placeholder" hidden>Không tải được ảnh</span>` : '<span class="product-placeholder">Hình ảnh đang cập nhật</span>'}
          ${product.rank ? `<span class="rank-badge ${product.rank <= 3 ? 'top3' : ''}">Hạng #${product.rank}</span>` : ''}
          ${product.score ? `<span class="score-badge">★ ${product.score.toFixed(1)}đ</span>` : ''}
        </button>
        <div class="product-body">
          <div class="product-meta"><span>${escapeHtml(product.categoryName)}</span><strong>${product.isFeatured ? '<span class="featured-tag">Nổi bật</span>' : escapeHtml(product.brandName || '')}</strong></div>
          <button type="button" class="product-title" onclick="openProductDetail(${product.id})">${escapeHtml(product.name)}</button>
          <div class="spec-chips">${(product.highlightSpecs || []).slice(0, 3).map(spec => `<span class="spec-chip">${escapeHtml(spec.fieldName)}: <b>${escapeHtml(spec.value)}</b></span>`).join('')}</div>
          <div class="price-row"><span class="price-current">${fmtVnd(product.price)}</span>${product.originalPrice && product.originalPrice > product.price ? `<span class="price-old">${fmtVnd(product.originalPrice)}</span>` : ''}${discountPercent ? `<span class="discount-badge">-${discountPercent}%</span>` : ''}</div>
          <div class="product-substats"><span>${product.ppScore ? `P/P: <b>${product.ppScore.toFixed(2)}</b>` : ''}</span><span>Đã bán: ${product.soldUnits.toLocaleString('vi-VN')}</span></div>
          <div class="product-actions"><button class="btn btn-primary btn-sm" onclick="addToCart(${product.id})">Thêm giỏ</button><button class="btn ${inCompare ? 'btn-secondary' : 'btn-outline'} btn-sm" data-compare-id="${product.id}" onclick="toggleCompare(${product.id})">${inCompare ? 'Đã chọn' : 'So sánh'}</button></div>
        </div>
      </article>`;
    }).join('');
    this.renderPagination(result.page, result.totalPages);
  },

  renderProductDetail(product, groupedSpecs, inCompare, fmtVnd, escapeHtml) {
    document.getElementById('detailTitle').textContent = product.name;
    document.getElementById('detailBody').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;flex-wrap:wrap">
        <div style="flex:1;min-width:260px">
          <div style="color:var(--text-muted);font-size:0.88rem;margin-bottom:6px">
            ${product.categoryIcon} ${escapeHtml(product.categoryName)} • Thương hiệu: <b>${escapeHtml(product.brandName || 'N/A')}</b> ${product.retailer ? `• Nguồn: ${escapeHtml(product.retailer)}` : ''} • SKU: <code>${escapeHtml(product.sku)}</code>
          </div>
          <div style="display:flex;align-items:baseline;gap:12px;margin:10px 0">
            <span style="font-size:1.75rem;font-weight:800;color:var(--primary)">${fmtVnd(product.price)}</span>
            ${product.originalPrice && product.originalPrice > product.price ? `<span class="price-old">${fmtVnd(product.originalPrice)}</span>` : ''}
          </div>
          <p style="color:#334155;font-size:0.93rem;margin-bottom:14px">${escapeHtml(product.description || '')}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="addToCart(${product.id})">🛒 Thêm vào giỏ hàng</button>
            <button class="btn ${inCompare ? 'btn-secondary' : 'btn-outline'} compare-detail-toggle" data-compare-id="${product.id}" onclick="toggleCompare(${product.id})">${inCompare ? '✓ Đã chọn' : '⚖️ Thêm so sánh'}</button>
            ${product.retailerUrl ? `<a class="btn btn-soft" href="${escapeHtml(product.retailerUrl)}" target="_blank">🔗 Nguồn (${escapeHtml(product.retailer || 'Đại lý')})</a>` : ''}
          </div>
        </div>
        <div style="min-width:220px;background:var(--bg);padding:14px;border-radius:12px;border:1px solid var(--border)">
          <div style="font-size:0.85rem;color:var(--text-muted)">Tình trạng kho</div>
          <div style="font-weight:700;color:${product.stockQuantity > 0 ? 'var(--success)' : 'var(--danger)'};margin-bottom:8px">${product.stockQuantity > 0 ? `Còn ${product.stockQuantity} sản phẩm` : 'Tạm hết hàng'}</div>
          <div style="font-size:0.85rem;color:var(--text-muted)">Đã bán: <b>${product.soldUnits.toLocaleString('vi-VN')}</b></div>
          <div style="font-size:0.85rem;color:var(--text-muted)">Đánh giá: <b>${product.averageRating || 0} / 5 ★</b> (${product.reviewCount})</div>
        </div>
      </div>
      ${product.scoreMetrics?.length ? `<div class="metric-grid">${product.scoreMetrics.map(metric => `<div class="metric-box"><div class="val">${escapeHtml(metric.value)}</div><div class="lbl">${escapeHtml(metric.label)}</div></div>`).join('')}</div>` : ''}
      <div style="margin-top:20px"><h3 style="margin-bottom:8px">📋 Thông số kỹ thuật</h3>
        ${Object.keys(groupedSpecs).length ? Object.entries(groupedSpecs).map(([section, rows]) => `<h4 style="margin-top:12px;color:var(--primary);font-size:0.92rem">${escapeHtml(section)}</h4><table class="spec-table">${rows.map(row => `<tr><th>${escapeHtml(row.fieldName)}</th><td>${escapeHtml(row.value)}</td></tr>`).join('')}</table>`).join('') : '<p style="color:var(--text-muted)">Chưa có thông số chi tiết.</p>'}
      </div>
      <div style="margin-top:24px;border-top:1px solid var(--border);padding-top:16px">
        <h3 style="margin-bottom:10px">⭐ Đánh giá khách hàng (${product.reviews.length})</h3>
        <form onsubmit="submitReview(event, ${product.id})" style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
          <select id="reviewRating" class="form-control" style="width:110px"><option value="5">5 ★ Tuyệt vời</option><option value="4">4 ★ Tốt</option><option value="3">3 ★ Khá</option><option value="2">2 ★ Trung bình</option><option value="1">1 ★ Kém</option></select>
          <input id="reviewComment" class="form-control" style="flex:1;min-width:200px" placeholder="Viết nhận xét của bạn về sản phẩm..." required />
          <button class="btn btn-primary" type="submit">Gửi đánh giá</button>
        </form>
        <div id="reviewList">${product.reviews.length ? product.reviews.map(review => `<div style="padding:10px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:0.85rem"><strong>${escapeHtml(review.userFullName)}</strong><span style="color:var(--warning)">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</span></div><div style="margin-top:4px;font-size:0.9rem">${escapeHtml(review.comment)}</div></div>`).join('') : '<p style="color:var(--text-muted);font-size:0.88rem">Chưa có đánh giá nào.</p>'}</div>
      </div>`;
  },

  setProductDetailMessage(message, escapeHtml) {
    document.getElementById('detailBody').innerHTML = message
      ? `<p style="color:var(--danger)">${escapeHtml(message)}</p>`
      : '<div style="text-align:center;padding:30px">Đang tải chi tiết sản phẩm...</div>';
  },

  updateAuth(state, escapeHtml) {
    const isAdmin = state.user?.role === 'Admin';
    const isCustomer = !!state.user && !isAdmin;
    const loggedIn = !!state.user;
    const trigger = document.getElementById('accountMenuTrigger');
    const identity = document.getElementById('accountMenuIdentity');

    document.getElementById('btnCompare').style.display = isAdmin ? 'none' : 'inline-flex';
    document.getElementById('btnCart').style.display = isAdmin ? 'none' : 'inline-flex';
    trigger.setAttribute('aria-label', loggedIn ? `Tài khoản ${state.user.fullName}` : 'Mở menu tài khoản');
    identity.innerHTML = loggedIn
      ? `<strong>${isAdmin ? 'Quản trị viên' : escapeHtml(state.user.fullName)}</strong><small>${escapeHtml(state.user.email || (isAdmin ? 'Admin' : 'Tài khoản khách hàng'))}</small>`
      : '<strong>Chào mừng bạn</strong><small>Đăng nhập để quản lý tài khoản và đơn hàng</small>';
    document.getElementById('accountProfileItem').hidden = !loggedIn;
    document.getElementById('accountOrdersItem').hidden = !isCustomer;
    document.getElementById('accountAdminItem').hidden = !isAdmin;
    document.getElementById('accountLoginItem').hidden = loggedIn;
    document.getElementById('accountMenuDivider').hidden = !loggedIn;
    document.getElementById('accountLogoutItem').hidden = !loggedIn;
    document.getElementById('compareCount').textContent = state.compareIds.length;
  },

  renderPagination(current, total) {
    const element = document.getElementById('pagination');
    if (total <= 1) { element.innerHTML = ''; return; }
    let html = `<button class="btn btn-outline btn-sm" ${current <= 1 ? 'disabled' : ''} onclick="loadProducts(${current - 1})">← Trước</button>`;
    for (let page = Math.max(1, current - 2); page <= Math.min(total, current + 2); page++) {
      html += `<button class="btn ${page === current ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadProducts(${page})">${page}</button>`;
    }
    html += `<button class="btn btn-outline btn-sm" ${current >= total ? 'disabled' : ''} onclick="loadProducts(${current + 1})">Sau →</button>`;
    element.innerHTML = html;
  },

  updateCartBadge(cart, animate = false) {
    window.PtitShopViews.animateBadge(document.getElementById('cartCount'), cart.totalItems || 0, animate);
  },

  renderCart(cart, fmtVnd, escapeHtml) {
    const body = document.getElementById('cartBody');
    document.getElementById('cartTotal').textContent = fmtVnd(cart.totalAmount || 0);
    document.getElementById('btnClearCart').style.display = cart.items?.length ? 'inline-flex' : 'none';
    if (!cart.items?.length) {
      body.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:40px">Giỏ hàng của bạn đang trống.</p>';
      return;
    }
    body.innerHTML = cart.items.map(item => `
      <div style="display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--border);align-items:center">
        <div style="font-size:2rem">${item.categoryIcon}</div>
        <div style="flex:1">
          <div style="font-weight:700;font-size:0.9rem">${escapeHtml(item.productName)}</div>
          <div style="color:var(--primary);font-weight:700;font-size:0.88rem">${fmtVnd(item.unitPrice)}</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:6px">
            <button class="btn btn-outline btn-sm" onclick="changeCartQty(${item.id}, ${item.quantity - 1})">-</button>
            <span style="min-width:24px;text-align:center;font-weight:700">${item.quantity}</span>
            <button class="btn btn-outline btn-sm" onclick="changeCartQty(${item.id}, ${item.quantity + 1})">+</button>
            <button class="btn btn-outline btn-sm" style="margin-left:auto;color:var(--danger)" onclick="removeCartItem(${item.id})">Xóa</button>
          </div>
        </div>
      </div>`).join('');
  }
};
