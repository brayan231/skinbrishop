/* ===== MEJORAS VSB (no modifica script.js) ===== */
(() => {
  const root = document.documentElement, $ = (id) => document.getElementById(id);
  document.querySelectorAll('.stats-grid .stat-card').forEach((c, i) => c.style.setProperty('--i', i));

  // Modo claro / oscuro
  const icon = () => { const b = $('themeToggle'); if (b) b.innerHTML = `<i class="fas fa-${root.dataset.theme === 'dark' ? 'sun' : 'moon'}"></i>`; };
  icon();
  $('themeToggle')?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('vsb-theme', root.dataset.theme); } catch (e) {}
    icon();
    if (window.Chart) { Chart.defaults.color = root.dataset.theme === 'dark' ? '#c1c8d4' : '#666'; }
  });

  // Recordar la sección donde estabas al recargar
  document.addEventListener('click', (e) => {
    const l = e.target.closest('.nav-link[data-section]');
    if (l) try { localStorage.setItem('vsb-section', l.dataset.section); } catch (x) {}
  });
  addEventListener('vsb-ready', () => setTimeout(() => {
    let s; try { s = localStorage.getItem('vsb-section'); } catch (e) {}
    if (s && s !== 'dashboard') document.querySelector(`.nav-link[data-section="${s}"]`)?.click();
  }, 400));

  // Pendientes y envíos en la pestaña del navegador
  const base = document.title, badges = ['pending-sales-badge', 'shipping-badge'].map($).filter(Boolean);
  const upd = () => { const n = badges.reduce((a, b) => a + (parseInt(b.textContent) || 0), 0); document.title = n ? `(${n}) ${base}` : base; };
  badges.forEach((b) => new MutationObserver(upd).observe(b, { childList: true, characterData: true, subtree: true }));
  upd();

  // Aviso sin internet
  const net = () => { $('offlineBanner').hidden = navigator.onLine; };
  addEventListener('online', net); addEventListener('offline', net); net();
})();

/* ===== VSB v2: barra inferior en celular + atajo de búsqueda ===== */
(() => {
  const tabs = [['dashboard','fa-tachometer-alt','Inicio'],['sales','fa-shopping-cart','Ventas'],['pending-sales','fa-clock','Pendientes'],['shipping','fa-shipping-fast','Envíos'],['clients','fa-users','Clientes']];
  const bar = document.createElement('nav');
  bar.className = 'vsb-tabbar'; bar.setAttribute('aria-label', 'Navegación rápida');
  bar.innerHTML = tabs.map(([s, i, t]) => `<button type="button" class="vsb-tab" data-go="${s}"><i class="fas ${i}"></i>${t}${s === 'pending-sales' ? '<em hidden></em>' : s === 'shipping' ? '<em hidden></em>' : ''}</button>`).join('');
  document.body.appendChild(bar);
  const link = (s) => document.querySelector(`.nav-link[data-section="${s}"]`);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    link(b.dataset.go)?.click(); scrollTo({ top: 0, behavior: 'smooth' });
  });
  const sync = () => {
    const act = document.querySelector('.nav-link.active')?.dataset.section;
    bar.querySelectorAll('.vsb-tab').forEach((b) => b.classList.toggle('on', b.dataset.go === act));
    [['pending-sales', 'pending-sales-badge'], ['shipping', 'shipping-badge']].forEach(([s, id]) => {
      const n = parseInt(document.getElementById(id)?.textContent) || 0, em = bar.querySelector(`[data-go="${s}"] em`);
      if (em) { em.textContent = n; em.hidden = !n; }
    });
  };
  const mo = new MutationObserver(sync);
  document.querySelectorAll('.nav-link, .pending-badge, .shipping-badge').forEach((el) => mo.observe(el, { attributes: true, childList: true, characterData: true, subtree: true }));
  sync();

  // En Ventas: "/" lleva al buscador de productos, Esc lo limpia
  document.addEventListener('keydown', (e) => {
    const box = document.querySelector('#sales-section:not(.hidden) #product-search-input');
    if (!box) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing) { e.preventDefault(); box.focus(); box.select(); }
    if (e.key === 'Escape' && document.activeElement === box) { box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true })); box.blur(); }
  });
})();

/* ===== Dashboard: saludo, fecha y accesos rápidos ===== */
(() => {
  const hr = new Date().getHours(), hi = hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('dashGreeting').textContent = `${hi} 👋`;
  document.getElementById('dashDate').textContent = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  document.querySelector('.dash-hero')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]'); if (b) document.querySelector(`.nav-link[data-section="${b.dataset.go}"]`)?.click();
  });
})();

/* ===== Ventas: diseño de caja (izquierda productos, derecha resumen) ===== */
(() => {
  const body = document.querySelector('#sales-section > .card > .card-body');
  if (!body || body.querySelector('.pos-layout')) return;
  const main = document.createElement('div'); main.className = 'pos-main';
  const side = document.createElement('aside'); side.className = 'pos-side';
  side.innerHTML = '<h3 class="pos-side-title"><i class="fas fa-receipt"></i> Resumen de la venta <span class="pos-count" id="pos-count">0</span></h3>';
  const take = (box, sels) => sels.forEach((q) => { const el = body.querySelector(':scope > ' + q); if (el) box.appendChild(el); });
  take(main, ['#sale-form', '.product-selector-section', '#quantity-controls']);
  take(side, ['.shopping-cart-section', '.discount-section', '.shipping-section', '.payment-section', '.totals-section', '.text-right']);
  const wrap = document.createElement('div'); wrap.className = 'pos-layout'; wrap.append(main, side); body.appendChild(wrap);
  const items = document.getElementById('cart-items'), badge = document.getElementById('pos-count');
  const upd = () => { badge.textContent = items.querySelectorAll('.cart-item').length; };
  if (items) { new MutationObserver(upd).observe(items, { childList: true, subtree: true }); upd(); }
})();
