window.PtitShopModels = window.PtitShopModels || {};

window.PtitShopModels.admin = {
  token: localStorage.getItem('ptit_token') || null,
  user: JSON.parse(localStorage.getItem('ptit_user') || 'null'),
  categories: [],
  brands: [],
  prodPage: 1
};
