window.PtitShopModels = window.PtitShopModels || {};

// Storefront model: persistent identity and compare state plus current page data.
window.PtitShopModels.store = {
  page: 1,
  pageSize: 20,
  categoryId: null,
  brandId: '',
  retailer: '',
  search: '',
  minPrice: '',
  maxPrice: '',
  sortBy: 'rank',
  featuredOnly: false,
  token: localStorage.getItem('ptit_token') || null,
  user: JSON.parse(localStorage.getItem('ptit_user') || 'null'),
  compareIds: JSON.parse(localStorage.getItem('ptit_compare') || '[]'),
  cart: { items: [], totalItems: 0, totalAmount: 0 }
};
