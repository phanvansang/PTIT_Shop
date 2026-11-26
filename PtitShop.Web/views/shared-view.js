window.PtitShopViews = window.PtitShopViews || {};

window.PtitShopViews.showToast = function showToast(message, type = '', duration = 3200, containerId = 'toast-container') {
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.textContent = message;
  document.getElementById(containerId).appendChild(element);
  setTimeout(() => element.remove(), duration);
};

window.PtitShopViews.showCartAddedToast = function showCartAddedToast(productName, onViewCart, containerId = 'toast-container') {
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
  action.addEventListener('click', () => { toast.remove(); onViewCart(); });

  copy.append(title, name);
  toast.append(icon, copy, action);
  document.getElementById(containerId).appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
};

window.PtitShopViews.openModal = id => document.getElementById(id).classList.add('open');
window.PtitShopViews.closeModal = id => document.getElementById(id).classList.remove('open');

window.PtitShopViews.animateBadge = function animateBadge(element, count, animate = false) {
  element.textContent = count || 0;
  if (!animate) return;
  element.classList.remove('cart-count-pop');
  void element.offsetWidth;
  element.classList.add('cart-count-pop');
  setTimeout(() => element.classList.remove('cart-count-pop'), 500);
};
