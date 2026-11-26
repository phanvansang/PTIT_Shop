window.PtitShopViews = window.PtitShopViews || {};
window.PtitShopViews.search = {
  renderProducts(result, state, fmtVnd, escapeHtml) {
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
      const shoppingActions = state.user?.role === 'Admin' ? '' : `<button class="btn btn-primary btn-sm" onclick="addSearchProductToCart(${product.id})">Thêm giỏ</button><button class="btn ${state.compareIds.includes(product.id) ? 'btn-secondary' : 'btn-outline'} btn-sm search-compare-toggle" data-compare-id="${product.id}" onclick="toggleSearchCompare(${product.id})">${state.compareIds.includes(product.id) ? 'Đã chọn' : 'So sánh'}</button>`;
      return `<article class="product-card">
        <button type="button" class="product-thumb" onclick="openSearchProductDetail(${product.id})" aria-label="Xem ${escapeHtml(product.name)}">
          ${product.imageUrl ? `<img loading="lazy" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><span class="product-placeholder" hidden>Không tải được ảnh</span>` : '<span class="product-placeholder">Hình ảnh đang cập nhật</span>'}
          ${product.rank ? `<span class="rank-badge ${product.rank <= 3 ? 'top3' : ''}">Hạng #${product.rank}</span>` : ''}
          ${product.score ? `<span class="score-badge">★ ${Number(product.score).toFixed(1)}đ</span>` : ''}
        </button>
        <div class="product-body">
          <div class="product-meta"><span>${escapeHtml(product.categoryName)}</span><strong>${product.isFeatured ? '<span class="featured-tag">Nổi bật</span>' : escapeHtml(product.brandName || '')}</strong></div>
          <button type="button" class="product-title" onclick="openSearchProductDetail(${product.id})">${escapeHtml(product.name)}</button>
          <div class="spec-chips">${highlights.slice(0, 3).map(spec => `<span class="spec-chip">${escapeHtml(spec.fieldName)}: <b>${escapeHtml(spec.value)}</b></span>`).join('')}</div>
          <div class="price-row"><span class="price-current">${fmtVnd(product.price)}</span>${discount ? `<span class="price-old">${fmtVnd(product.originalPrice)}</span><span class="discount-badge">-${discount}%</span>` : ''}</div>
          <div class="product-substats"><span>${product.ppScore ? `P/P: <b>${Number(product.ppScore).toFixed(2)}</b>` : ''}</span><span>Đã bán: ${Number(product.soldUnits || 0).toLocaleString('vi-VN')}</span></div>
          <div class="product-actions">${shoppingActions}<button class="btn btn-outline btn-sm" onclick="openSearchProductDetail(${product.id})">Xem chi tiết</button></div>
        </div>
      </article>`;
    }).join('');
    this.renderPagination(result.page || state.page, result.totalPages || 1);
  },

  renderPagination(current, total) {
    const element = document.getElementById('searchPagination');
    if (total <= 1) { element.innerHTML = ''; return; }
    const buttons = [`<button class="btn btn-outline btn-sm" ${current <= 1 ? 'disabled' : ''} onclick="goSearchPage(${current - 1})">← Trước</button>`];
    for (let page = Math.max(1, current - 2); page <= Math.min(total, current + 2); page++) {
      buttons.push(`<button class="btn ${page === current ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="goSearchPage(${page})">${page}</button>`);
    }
    buttons.push(`<button class="btn btn-outline btn-sm" ${current >= total ? 'disabled' : ''} onclick="goSearchPage(${current + 1})">Sau →</button>`);
    element.innerHTML = buttons.join('');
  },

  renderBrandFilters(state, escapeHtml) {
    const grid = document.getElementById('brandFilterGrid');
    const brands = state.brands || [];
    const visible = state.brandsExpanded ? brands : brands.slice(0, 6);
    grid.innerHTML = `<button type="button" class="brand-filter-chip ${state.brandId ? '' : 'active'}" onclick="selectSearchBrand('')">Tất cả</button>` +
      visible.map(brand => `<button type="button" class="brand-filter-chip ${String(brand.id) === String(state.brandId) ? 'active' : ''}" onclick="selectSearchBrand('${brand.id}')">${escapeHtml(brand.name)}</button>`).join('');
    const more = document.getElementById('showMoreBrands');
    more.hidden = brands.length <= 6;
    more.textContent = state.brandsExpanded ? 'Thu gọn' : 'Xem thêm';
  },

  updateCartBadge(cart, animate = false) {
    window.PtitShopViews.animateBadge(document.getElementById('searchCartCount'), cart.totalItems || 0, animate);
  },

  updateCompareBadge(state) {
    document.getElementById('searchCompareCount').textContent = state.compareIds.length;
  },

  renderCart(state, fmtVnd, escapeHtml) {
    const body = document.getElementById('searchCartBody');
    const items = state.cart.items || [];
    document.getElementById('searchCartTotal').textContent = fmtVnd(state.cart.totalAmount || 0);
    document.getElementById('searchClearCartButton').hidden = items.length === 0;
    document.getElementById('searchCheckoutButton').disabled = items.length === 0;
    this.updateCartBadge(state.cart);
    if (!items.length) {
      body.innerHTML = '<p class="search-cart-empty">Giỏ hàng của bạn đang trống.</p>';
      return;
    }
    body.innerHTML = items.map(item => `<article class="search-cart-item">
      <div class="search-cart-thumb">${item.imageUrl ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.productName)}" />` : escapeHtml(item.categoryIcon || '▣')}</div>
      <div class="search-cart-item-main"><strong>${escapeHtml(item.productName)}</strong><small>${fmtVnd(item.unitPrice)} · Còn ${item.stockQuantity}</small>
        <div class="search-cart-item-actions"><button type="button" onclick="updateSearchCartItem(${item.id},${item.quantity - 1})">−</button><span>${item.quantity}</span><button type="button" onclick="updateSearchCartItem(${item.id},${item.quantity + 1})">+</button><button class="search-cart-remove" type="button" onclick="removeSearchCartItem(${item.id})">Xóa</button><b>${fmtVnd(item.subtotal)}</b></div>
      </div>
    </article>`).join('');
  }
};
