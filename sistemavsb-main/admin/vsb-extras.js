/* ============================================================
   VSB EXTRAS — Gastos, Utilidad, Cierre de caja, Proveedores,
   Respaldo e Historial de cambios.
   Se carga DESPUÉS de script.js y no modifica tus archivos.
   ============================================================ */
(() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => 'S/ ' + (Number(n) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ymOf = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const isoDay = (d) => ymOf(d) + '-' + String(d.getDate()).padStart(2, '0');
  const parseSaleDate = (s) => { const p = String(s || '').split('/'); return p.length === 3 ? new Date(+p[2], +p[1] - 1, +p[0]) : null; };

  /* ---------- Cálculos (puros) ---------- */
  function calcProfit(sales, products, expenses, ym) {
    const cost = new Map((products || []).map((p) => [p.id, Number(p.cost) || 0]));
    let revenue = 0, cogs = 0, missing = 0, count = 0; const byProd = {};
    (sales || []).forEach((s) => {
      const d = parseSaleDate(s.date); if (!d || ymOf(d) !== ym) return;
      count++; revenue += Number(s.total) || 0;
      (s.items || []).forEach((it) => {
        const c = cost.get(it.productId) || 0; if (!c) missing++;
        const q = Number(it.quantity) || 0; cogs += c * q;
        const r = byProd[it.name] || (byProd[it.name] = { name: it.name, qty: 0, profit: 0 });
        r.qty += q; r.profit += ((Number(it.price) || 0) - c) * q;
      });
    });
    const exp = (expenses || []).filter((e) => String(e.date || '').startsWith(ym)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const gross = revenue - cogs;
    return { count, revenue, cogs, gross, exp, net: gross - exp, margin: revenue ? ((gross - exp) / revenue) * 100 : 0, missing,
      top: Object.values(byProd).sort((a, b) => b.profit - a.profit).slice(0, 5) };
  }
  function calcCash(sales, day) {
    const by = {}; let total = 0;
    (sales || []).forEach((s) => {
      const d = parseSaleDate(s.date); if (!d || isoDay(d) !== day) return;
      const m = s.paymentMethod || 'otro', t = Number(s.total) || 0;
      (by[m] = by[m] || { count: 0, total: 0 }); by[m].count++; by[m].total += t; total += t;
    });
    const cash = Object.entries(by).filter(([m]) => /efect|cash/i.test(m)).reduce((a, [, v]) => a + v.total, 0);
    return { by, total, cash };
  }
  if (typeof document === 'undefined') { module.exports = { calcProfit, calcCash, parseSaleDate }; return; }

  /* ---------- Estado ---------- */
  const S = { expenses: [], suppliers: [], purchases: [], cashClosings: [], auditLog: [], sales: [], products: [], categories: [], shippingCities: [] };
  const loaded = {}; const pubState = { at: 0, count: 0, error: '' };
  const ui = { expMonth: ymOf(new Date()), profMonth: ymOf(new Date()), cashDay: isoDay(new Date()) };
  const CATS = ['Publicidad', 'Envíos', 'Empaques', 'Transporte', 'Servicios', 'Sueldos', 'Otros'];
  const DEFS = {
    expenses:  { label: 'Gastos', icon: 'fa-receipt', title: 'Gastos', lock: true },
    profit:    { label: 'Utilidad', icon: 'fa-coins', title: 'Utilidad y márgenes', lock: true },
    cash:      { label: 'Cierre de caja', icon: 'fa-cash-register', title: 'Cierre de caja' },
    suppliers: { label: 'Proveedores', icon: 'fa-truck-loading', title: 'Proveedores y compras' },
    backup:    { label: 'Respaldo', icon: 'fa-shield-alt', title: 'Respaldo de datos', lock: true },
    audit:     { label: 'Historial', icon: 'fa-history', title: 'Historial de cambios', lock: true },
    store:     { label: 'Tienda web', icon: 'fa-store', title: 'Tienda web (catálogo público)' }
  };
  let current = null, auditOn = false, unlocked = false;
  const $ = (s, r = document) => r.querySelector(s);
  const G = (n) => S[n] || [];
  const notify = (m, t = 'success') => { try { showAlert(m, t); } catch (e) { alert(m); } };
  const db = () => firebase.database();

  /* ---------- PIN de administrador (candado de pantalla) ---------- */
  const sha = async (t) => {
    if (!(window.crypto && crypto.subtle)) return 'b64:' + btoa(t);
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  };
  async function unlock() {
    if (unlocked) return true;
    const h = localStorage.getItem('vsb-pin');
    if (!h) {
      const p = prompt('Crea un PIN de administrador (4 a 8 números). Protege Gastos, Utilidad, Respaldo e Historial en este dispositivo:');
      if (!p || !/^\d{4,8}$/.test(p)) { if (p !== null) alert('PIN no válido.'); return false; }
      localStorage.setItem('vsb-pin', await sha(p)); unlocked = true; return true;
    }
    const p = prompt('PIN de administrador:');
    if (p && (await sha(p)) === h) { unlocked = true; return true; }
    if (p !== null) alert('PIN incorrecto.');
    return false;
  }

  /* ---------- Datos propios en Firebase ---------- */
  function listen(name, limit) {
    try {
      let r = db().ref(name); if (limit) r = r.limitToLast(limit);
      r.on('value', (snap) => {
        const v = snap.val() || {};
        S[name] = Object.entries(v).map(([k, x]) => ({ ...x, _k: k }));
        loaded[name] = true;
        if (name === 'products' || name === 'categories' || name === 'shippingCities') publishCatalog();
        if (current) render(current);
      }, () => {});
    } catch (e) { /* sin conexión */ }
  }
  const push = (name, obj) => db().ref(name).push({ ...obj, ts: Date.now() });

  /* ---------- Catálogo público para la tienda web (SIN costos) ---------- */
  let pubTimer = null, lastPub = '';
  function publishCatalog(force) {
    clearTimeout(pubTimer);
    pubTimer = setTimeout(async () => {
      if (!(loaded.products && loaded.categories && loaded.shippingCities)) return; // nunca publicar si la lectura falló
      try {
        const clean = ({ _k, ...x }) => x;
        const products = S.products.filter((p) => p && p.name).sort((a, b) => (a.id || 0) - (b.id || 0)).map((p) => ({
          id: p.id, name: p.name, category: p.category || '', price: Number(p.price) || 0,
          stock: Math.max(0, Number(p.stock) || 0), description: p.description || '', image: p.image || '' }));
        const categories = S.categories.map(clean), cities = S.shippingCities.map(clean);
        const sig = JSON.stringify([products, categories, cities]);
        if (!force && sig === lastPub) return;
        await Promise.all([db().ref('publicCatalog').set(products), db().ref('publicCategories').set(categories), db().ref('publicShipping').set(cities)]);
        lastPub = sig; Object.assign(pubState, { at: Date.now(), count: products.length, error: '' });
      } catch (e) { pubState.error = 'No se pudo publicar. Revisa tu conexión y los permisos.'; }
      if (current === 'store') render('store');
    }, 1500);
  }

  /* ---------- Historial de cambios (registra escrituras a la base) ---------- */
  function patchAudit() {
    try {
      const R = firebase.database.Reference.prototype;
      let dev = localStorage.getItem('vsb-device'); if (!dev) { dev = 'Equipo-' + Math.random().toString(36).slice(2, 6); localStorage.setItem('vsb-device', dev); }
      const last = {};
      ['set', 'update', 'remove'].forEach((m) => {
        const orig = R[m]; if (typeof orig !== 'function') return;
        R[m] = function (...a) {
          const p = orig.apply(this, a);
          try {
            const path = String(this.toString()).replace(/^https?:\/\/[^/]+/, '') || '/';
            const key = m + path;
            if (!path.startsWith('/auditLog') && !path.startsWith('/public') && Date.now() - (last[key] || 0) > 3000) {
              last[key] = Date.now();
              Promise.resolve(p).then(() => push('auditLog', { action: m, path, device: (firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.email) || dev })).catch(() => {});
            }
          } catch (e) { /* nunca romper el guardado */ }
          return p;
        };
      });
    } catch (e) { /* si no se puede, el sistema sigue igual */ }
  }

  /* ---------- Vistas ---------- */
  const head = (t, s) => `<div class="section-header"><h2><i class="fas ${DEFS[current].icon}"></i> ${t}</h2></div><p class="vx-sub">${s}</p>`;
  const stat = (ic, v, l) => `<div class="stat-card"><div class="stat-icon"><i class="fas ${ic}"></i></div><div class="stat-info"><h3>${v}</h3><p>${l}</p></div></div>`;
  const tbl = (cols, rows, empty) => rows.length
    ? `<div class="table-responsive"><table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : `<div class="empty-state"><i class="fas fa-inbox"></i><p>${empty}</p></div>`;
  const field = (id, label, extra = '') => `<div class="form-group"><label class="form-label">${label}</label><input id="${id}" class="form-control" ${extra}></div>`;

  const R = {
    expenses() {
      const rows = S.expenses.filter((e) => String(e.date).startsWith(ui.expMonth)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const total = rows.reduce((a, e) => a + (+e.amount || 0), 0);
      return head('Gastos', 'Anota todo lo que sale de tu bolsillo: publicidad, envíos, empaques, transporte.') + `
      <div class="card"><div class="card-header"><h3><i class="fas fa-plus-circle"></i> Nuevo gasto</h3></div><div class="card-body">
        <div class="form-row">${field('ex-date', 'Fecha', `type="date" value="${isoDay(new Date())}"`)}
          <div class="form-group"><label class="form-label">Categoría</label><select id="ex-cat" class="form-control">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></div></div>
        <div class="form-row">${field('ex-desc', 'Descripción', 'placeholder="Ej: Anuncios en Instagram"')}${field('ex-amt', 'Monto (S/)', 'type="number" step="0.01" min="0"')}</div>
        <button class="btn btn-primary" data-act="addExpense"><i class="fas fa-save"></i> Guardar gasto</button></div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-list"></i> Gastos del mes: ${money(total)}</h3>
        <input type="month" class="form-control vx-month" data-bind="expMonth" value="${ui.expMonth}"></div><div class="card-body">
        ${tbl(['Fecha', 'Categoría', 'Descripción', 'Monto', ''], rows.map((e) => `<tr><td>${esc(e.date)}</td><td>${esc(e.category)}</td><td>${esc(e.description)}</td><td>${money(e.amount)}</td><td><button class="btn btn-danger btn-sm" data-act="delExpense" data-k="${esc(e._k)}"><i class="fas fa-trash"></i></button></td></tr>`), 'No hay gastos en este mes.')}
      </div></div>`;
    },
    profit() {
      const r = calcProfit(G('sales'), G('products'), S.expenses, ui.profMonth);
      return head('Utilidad y márgenes', 'Cuánto ganas de verdad: ventas menos costo de los productos menos gastos.') + `
      <div class="card"><div class="card-body"><label class="form-label">Mes</label><input type="month" class="form-control vx-month" data-bind="profMonth" value="${ui.profMonth}"></div></div>
      ${r.missing ? `<div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i><span>${r.missing} producto(s) vendidos no tienen costo cargado. Edítalos en Productos para que la utilidad sea exacta.</span></div>` : ''}
      <div class="stats-grid">${stat('fa-shopping-cart', money(r.revenue), `Ventas (${r.count})`)}${stat('fa-box', money(r.cogs), 'Costo de productos')}${stat('fa-chart-line', money(r.gross), 'Utilidad bruta')}
        ${stat('fa-receipt', money(r.exp), 'Gastos del mes')}${stat('fa-coins', money(r.net), 'Utilidad neta')}${stat('fa-percentage', r.margin.toFixed(1) + '%', 'Margen neto')}</div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-trophy"></i> Productos que más ganancia dejan</h3></div><div class="card-body">
        ${tbl(['Producto', 'Unidades', 'Ganancia'], r.top.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.qty}</td><td>${money(p.profit)}</td></tr>`), 'Aún no hay ventas este mes.')}</div></div>
      <p class="vx-sub">Las ventas se cuentan por su fecha de registro y por su total. El costo usa el valor actual de cada producto.</p>`;
    },
    cash() {
      const c = calcCash(G('sales'), ui.cashDay);
      const rows = Object.entries(c.by).map(([m, v]) => `<tr><td>${esc(m)}</td><td>${v.count}</td><td>${money(v.total)}</td></tr>`);
      return head('Cierre de caja', 'Cuadra lo que vendiste en el día con el efectivo que tienes en mano.') + `
      <div class="card"><div class="card-body"><label class="form-label">Día</label><input type="date" class="form-control vx-month" data-bind="cashDay" value="${ui.cashDay}"></div></div>
      <div class="stats-grid">${stat('fa-receipt', money(c.total), 'Vendido en el día')}${stat('fa-money-bill-wave', money(c.cash), 'Efectivo esperado')}</div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-credit-card"></i> Por método de pago</h3></div><div class="card-body">${tbl(['Método', 'Ventas', 'Total'], rows, 'No hubo ventas este día.')}</div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-calculator"></i> Cuadre</h3></div><div class="card-body">
        <div class="form-row">${field('ca-count', 'Efectivo contado (S/)', `type="number" step="0.01" min="0" data-expected="${c.cash}"`)}
          <div class="form-group"><label class="form-label">Diferencia</label><div id="ca-diff" class="vx-diff">—</div></div></div>
        ${field('ca-notes', 'Notas', 'placeholder="Opcional"')}
        <button class="btn btn-success" data-act="saveCash"><i class="fas fa-lock"></i> Guardar cierre</button></div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-history"></i> Últimos cierres</h3></div><div class="card-body">
        ${tbl(['Día', 'Vendido', 'Esperado', 'Contado', 'Diferencia'], S.cashClosings.slice().sort((a, b) => b.ts - a.ts).slice(0, 10).map((x) => `<tr><td>${esc(x.day)}</td><td>${money(x.total)}</td><td>${money(x.expectedCash)}</td><td>${money(x.countedCash)}</td><td class="${x.diff < 0 ? 'vx-neg' : 'vx-pos'}">${money(x.diff)}</td></tr>`), 'Aún no guardas cierres.')}</div></div>`;
    },
    suppliers() {
      const tot = {}; S.purchases.forEach((p) => { tot[p.supplier] = (tot[p.supplier] || 0) + (+p.amount || 0); });
      return head('Proveedores y compras', 'Quién te vende y cuánto le has comprado.') + `
      <div class="card"><div class="card-header"><h3><i class="fas fa-user-plus"></i> Nuevo proveedor</h3></div><div class="card-body">
        <div class="form-row">${field('su-name', 'Nombre')}${field('su-phone', 'Teléfono / WhatsApp')}</div>${field('su-note', 'Qué te vende', 'placeholder="Ej: Skincare coreano, mascarillas"')}
        <button class="btn btn-primary" data-act="addSupplier"><i class="fas fa-save"></i> Guardar proveedor</button></div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-address-book"></i> Mis proveedores</h3></div><div class="card-body">
        ${tbl(['Proveedor', 'Contacto', 'Vende', 'Comprado', ''], S.suppliers.map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.phone)}</td><td>${esc(s.note)}</td><td>${money(tot[s.name])}</td><td><button class="btn btn-danger btn-sm" data-act="delSupplier" data-k="${esc(s._k)}"><i class="fas fa-trash"></i></button></td></tr>`), 'Aún no registras proveedores.')}</div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-shopping-basket"></i> Registrar compra</h3></div><div class="card-body">
        <div class="form-row"><div class="form-group"><label class="form-label">Proveedor</label><select id="pu-sup" class="form-control">${S.suppliers.map((s) => `<option>${esc(s.name)}</option>`).join('')}</select></div>${field('pu-date', 'Fecha', `type="date" value="${isoDay(new Date())}"`)}</div>
        <div class="form-row">${field('pu-desc', 'Qué compraste')}${field('pu-amt', 'Monto (S/)', 'type="number" step="0.01" min="0"')}</div>
        <button class="btn btn-primary" data-act="addPurchase"><i class="fas fa-save"></i> Guardar compra</button></div></div>
      <div class="card"><div class="card-header"><h3><i class="fas fa-list"></i> Compras recientes</h3></div><div class="card-body">
        ${tbl(['Fecha', 'Proveedor', 'Detalle', 'Monto'], S.purchases.slice().sort((a, b) => b.ts - a.ts).slice(0, 15).map((p) => `<tr><td>${esc(p.date)}</td><td>${esc(p.supplier)}</td><td>${esc(p.description)}</td><td>${money(p.amount)}</td></tr>`), 'Aún no registras compras.')}</div></div>`;
    },
    backup() {
      const t = +localStorage.getItem('vsb-last-backup');
      return head('Respaldo de datos', 'Una copia de todo tu sistema, guardada en tu equipo.') + `
      <div class="card"><div class="card-body"><p>Último respaldo: <strong>${t ? new Date(t).toLocaleString('es-PE') : 'nunca'}</strong></p>
        <p class="vx-sub">Incluye ventas, productos, clientes, categorías, inventario, gastos, proveedores y cierres. Hazlo una vez por semana y guarda el archivo en tu correo o en Drive.</p>
        <button class="btn btn-primary btn-lg" data-act="backup"><i class="fas fa-download"></i> Descargar respaldo completo</button></div></div>`;
    },
    store() {
      const n = S.products.filter((p) => p && p.name).length;
      return head('Tienda web', 'Lo que tus clientes verán en la página: una copia limpia de tus productos, sin costos.') + `
      <div class="stats-grid">${stat('fa-store', pubState.count || '—', 'Productos publicados')}${stat('fa-boxes', n, 'Productos en el sistema')}${stat('fa-clock', pubState.at ? new Date(pubState.at).toLocaleTimeString('es-PE') : '—', 'Última publicación')}</div>
      ${pubState.error ? `<div class="alert alert-danger"><i class="fas fa-times-circle"></i><span>${esc(pubState.error)}</span></div>` : ''}
      <div class="card"><div class="card-body">
        <p>Cada vez que agregas o editas un producto, categoría o ciudad de envío, la tienda se actualiza sola.</p>
        <p class="vx-sub">Se publica: nombre, categoría, precio, stock, descripción y foto. <strong>Nunca</strong> se publica el costo, el stock mínimo, tus ventas ni tus clientes.</p>
        <button class="btn btn-primary" data-act="publishNow"><i class="fas fa-cloud-upload-alt"></i> Publicar ahora</button></div></div>`;
    },
    audit() {
      return head('Historial de cambios', 'Cada vez que se guarda algo en el sistema queda una marca.') + `
      <div class="card"><div class="card-body">${tbl(['Fecha y hora', 'Acción', 'Qué se tocó', 'Usuario'], S.auditLog.slice().sort((a, b) => b.ts - a.ts).slice(0, 200).map((x) => `<tr><td>${new Date(x.ts).toLocaleString('es-PE')}</td><td>${esc(x.action)}</td><td>${esc(x.path)}</td><td>${esc(x.device)}</td></tr>`), 'Todavía no hay movimientos registrados.')}</div></div>`;
    }
  };
  const render = (k) => { const el = document.getElementById(k + '-section'); if (el && R[k]) el.innerHTML = R[k](); };

  /* ---------- Acciones ---------- */
  const v = (id) => ($('#' + id) || {}).value || '';
  const ACT = {
    addExpense() {
      const amount = parseFloat(v('ex-amt')), description = v('ex-desc').trim();
      if (!(amount > 0) || !description) return notify('Escribe la descripción y un monto mayor a 0.', 'error');
      push('expenses', { date: v('ex-date') || isoDay(new Date()), category: v('ex-cat'), description, amount }).then(() => notify('Gasto guardado'));
    },
    delExpense(b, k) { if (confirm('¿Eliminar este gasto?')) db().ref('expenses/' + k).remove(); },
    saveCash() {
      const c = calcCash(G('sales'), ui.cashDay), counted = parseFloat(v('ca-count'));
      if (isNaN(counted)) return notify('Escribe el efectivo que contaste.', 'error');
      push('cashClosings', { day: ui.cashDay, total: c.total, expectedCash: c.cash, countedCash: counted, diff: counted - c.cash, byMethod: c.by, notes: v('ca-notes') }).then(() => notify('Cierre guardado'));
    },
    addSupplier() {
      const name = v('su-name').trim(); if (!name) return notify('Escribe el nombre del proveedor.', 'error');
      push('suppliers', { name, phone: v('su-phone').trim(), note: v('su-note').trim() }).then(() => notify('Proveedor guardado'));
    },
    delSupplier(b, k) { if (confirm('¿Eliminar este proveedor?')) db().ref('suppliers/' + k).remove(); },
    addPurchase() {
      const amount = parseFloat(v('pu-amt')), supplier = v('pu-sup');
      if (!supplier || !(amount > 0)) return notify('Elige un proveedor y escribe el monto.', 'error');
      push('purchases', { supplier, date: v('pu-date'), description: v('pu-desc').trim(), amount }).then(() => notify('Compra guardada'));
    },
    publishNow() { publishCatalog(true); notify('Publicando catálogo…'); },
    async backup() {
      try {
        const snap = await db().ref().once('value'), data = snap.val() || {}; delete data.auditLog;
        const blob = new Blob([JSON.stringify({ app: 'Sistema VSB', exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vsb-respaldo-' + isoDay(new Date()) + '.json';
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
        localStorage.setItem('vsb-last-backup', String(Date.now())); render('backup'); updateDot(); notify('Respaldo descargado');
      } catch (e) { notify('No se pudo crear el respaldo. Revisa tu conexión.', 'error'); }
    }
  };

  /* ---------- Navegación propia ---------- */
  async function open(k) {
    if (DEFS[k].lock && !(await unlock())) return;
    if (k === 'audit' && !auditOn) { auditOn = true; listen('auditLog', 200); }
    document.querySelectorAll('.section').forEach((s) => s.classList.add('hidden'));
    $('#' + k + '-section').classList.remove('hidden');
    document.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('active'));
    document.querySelectorAll('.vx-link').forEach((l) => l.classList.toggle('active', l.dataset.vx === k));
    const h = $('.page-title h1'); if (h) setTimeout(() => { h.textContent = DEFS[k].title; }, 0);
    $('.sidebar') && $('.sidebar').classList.remove('active'); $('#sidebarOverlay') && $('#sidebarOverlay').classList.remove('active');
    current = k; render(k); window.scrollTo(0, 0);
  }
  function updateDot() {
    const t = +localStorage.getItem('vsb-last-backup'), old = !t || Date.now() - t > 7 * 864e5;
    const l = $('.vx-link[data-vx="backup"]'); if (l) l.classList.toggle('vx-alert', old);
  }

  const CSS = `
  .sidebar,.sidebar-nav{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent}
  .vx-label{margin:14px 16px 6px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.45)}
  .vx-link{display:flex;align-items:center;gap:12px;padding:11px 16px;margin-bottom:4px;border-left:3px solid transparent;border-radius:var(--radius-lg);color:var(--sidebar-text);text-decoration:none;font-size:15px;font-weight:500;position:relative;transition:all var(--transition-base)}
  .vx-link i{width:20px;text-align:center}.vx-link:hover{background:var(--sidebar-hover);color:#fff}
  .vx-link.active{background:var(--sidebar-hover);color:#fff;border-left-color:var(--sidebar-active);font-weight:600}
  .vx-link.vx-alert::after{content:"";width:8px;height:8px;border-radius:50%;background:var(--danger);margin-left:auto}
  .vx-sub{color:var(--gray-600);margin:-8px 0 18px;font-size:14px}
  .vx-month{max-width:220px}.vx-diff{padding:10px 14px;border-radius:var(--radius-md);background:var(--gray-100);font-weight:700}
  .vx-neg{color:var(--danger);font-weight:700}.vx-pos{color:var(--success);font-weight:700}`;

  function init() {
    if (window.__vsbExtras) return; // evita iniciar dos veces
    const nav = $('.sidebar-nav'), host = $('.content-container');
    if (!nav || !host || typeof firebase === 'undefined') return;
    window.__vsbExtras = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    nav.insertAdjacentHTML('beforeend', '<div class="vx-label">Administración</div>' + Object.entries(DEFS).map(([k, d]) =>
      `<div class="nav-item"><a href="#" class="vx-link" data-vx="${k}"><i class="fas ${d.icon}"></i><span>${d.label}</span></a></div>`).join(''));
    Object.keys(DEFS).forEach((k) => { const el = document.createElement('div'); el.id = k + '-section'; el.className = 'section vx-sec hidden'; host.appendChild(el); });
    nav.addEventListener('click', (e) => { const a = e.target.closest('.vx-link'); if (a) { e.preventDefault(); open(a.dataset.vx); } });
    document.addEventListener('click', (e) => {
      if (e.target.closest('.nav-link')) { document.querySelectorAll('.vx-link').forEach((l) => l.classList.remove('active')); current = null; }
      const b = e.target.closest('.vx-sec [data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b, b.dataset.k);
    });
    document.addEventListener('change', (e) => { const t = e.target.closest('.vx-sec [data-bind]'); if (t) { ui[t.dataset.bind] = t.value; if (current) render(current); } });
    document.addEventListener('input', (e) => {
      if (e.target.id !== 'ca-count') return;
      const d = parseFloat(e.target.value) - parseFloat(e.target.dataset.expected), box = $('#ca-diff');
      if (box) { box.textContent = isNaN(d) ? '—' : money(d); box.className = 'vx-diff ' + (d < 0 ? 'vx-neg' : 'vx-pos'); }
    });
    ['expenses', 'suppliers', 'purchases', 'cashClosings', 'sales', 'products', 'categories', 'shippingCities'].forEach((n) => listen(n));
    patchAudit(); updateDot();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();