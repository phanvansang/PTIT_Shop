window.PtitShopModels = window.PtitShopModels || {};

let cachedSearchUser = null;
try { cachedSearchUser = JSON.parse(localStorage.getItem('ptit_user') || 'null'); } catch { cachedSearchUser = null; }

window.PtitShopModels.search = {
  page: 1,
  pageSize: 20,
  search: '',
  categoryId: '',
  brandId: '',
  retailer: '',
  minPrice: '',
  maxPrice: '',
  sortBy: 'rank',
  featuredOnly: false,
  token: localStorage.getItem('ptit_token') || null,
  user: cachedSearchUser,
  brands: [],
  brandsExpanded: false,
  compareIds: (() => { try { return JSON.parse(localStorage.getItem('ptit_compare') || '[]').map(Number); } catch { return []; } })(),
  cart: { items: [], totalItems: 0, totalAmount: 0 }
};
