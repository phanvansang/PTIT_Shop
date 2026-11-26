window.PtitShopViews = window.PtitShopViews || {};
window.PtitShopViews.admin = {
  setAuthenticated(isAdmin) {
    document.getElementById('adminLoginGate').style.display = isAdmin ? 'none' : 'flex';
    document.getElementById('adminApp').style.display = isAdmin ? 'grid' : 'none';
  },

  activateSection(name, button) {
    document.querySelectorAll('.admin-main section').forEach(section => { section.style.display = 'none'; });
    document.getElementById(`sec-${name}`).style.display = 'block';
    document.querySelectorAll('.admin-nav-btn').forEach(element => element.classList.remove('active'));
    if (button) button.classList.add('active');
  }
};
