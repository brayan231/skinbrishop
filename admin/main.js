import { db } from './firebase-config.js';
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const CONFIG = {
  storeName: "SkinBri Shop",
  whatsappNumber: "519XXXXXXXX", // ⚠️ CAMBIA ESTO
  currency: "PEN"
};

let allProducts = [];
let currentCart = JSON.parse(localStorage.getItem('skinbri_cart_v1')) || [];
let currentFilters = { category: "Todos", search: "", sort: "default" };

const formatMoney = (amount) => new Intl.NumberFormat('es-PE', { 
  style: 'currency', currency: CONFIG.currency, minimumFractionDigits: 0 
}).format(amount);

/* DOM Elements */
const DOM = {
  grid: document.getElementById('product-grid'),
  chips: document.getElementById('filter-chips'),
  count: document.getElementById('cart-count'),
  cartDrawer: document.getElementById('cart-drawer'),
  cartBody: document.getElementById('cart-body'),
  cartSubtotal: document.getElementById('cart-subtotal'),
  cartFooter: document.getElementById('cart-footer'),
  overlay: document.getElementById('overlay'),
  modal: document.getElementById('product-modal'),
  modalBody: document.getElementById('modal-body'),
  toasts: document.getElementById('toasts'),
  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select')
};

function init() {
  setupEvents();
  loadFirebase();
  updateCartUI();
}

function loadFirebase() {
  onValue(ref(db, 'products'), (snapshot) => {
    const data = snapshot.val();
    if (!data) { DOM.grid.innerHTML = '<p class="empty-msg">No hay productos.</p>'; return; }

    allProducts = Object.entries(data).map(([id, p]) => ({
      id: id,
      name: p.name || p.nombre || "Producto",
      brand: p.brand || p.marca || "SkinBri",
      category: p.category || p.categoria || "General",
      price: Number(p.price || p.precio || 0),
      stock: Number(p.stock || p.cantidad || 0),
      image: p.image || p.imagen || "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=500&q=80",
      description: p.description || p.descripcion || "Fórmula de alta calidad."
    }));
    render();
  });
}

function render() {
  renderChips();
  renderGrid();
}

function renderChips() {
  const cats = ["Todos", ...new Set(allProducts.map(p => p.category))];
  DOM.chips.innerHTML = cats.map(c => `
    <button class="${currentFilters.category === c ? 'active' : ''}" data-cat="${c}">${c}</button>
  `).join('');
}

function renderGrid() {
  let filtered = [...allProducts];
  if (currentFilters.category !== "Todos") filtered = filtered.filter(p => p.category === currentFilters.category);
  if (currentFilters.search) {
    const q = currentFilters.search.toLowerCase();
    filtered = filtered.filter(p => p.name.toLowerCase().includes(q));
  }
  if (currentFilters.sort === "price-asc") filtered.sort((a,b) => a.price - b.price);
  if (currentFilters.sort === "price-desc") filtered.sort((a,b) => b.price - a.price);

  DOM.grid.innerHTML = filtered.map(p => `
    <div class="tarjeta-producto" data-id="${p.id}">
      <div class="tarjeta-imagen">
        <img src="${p.image}" alt="${p.name}" loading="lazy">
      </div>
      <div class="tarjeta-info">
        <h3>${p.name}</h3>
        <span class="precio">${formatMoney(p.price)}</span>
      </div>
    </div>
  `).join('');
}

function addToCart(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p || p.stock <= 0) return showToast("Sin stock", "error");

  const item = currentCart.find(x => x.id === id);
  if (item) {
    if (item.qty < p.stock) item.qty++;
    else return showToast("Límite alcanzado", "error");
  } else {
    currentCart.push({ id, qty: 1 });
  }
  localStorage.setItem('skinbri_cart_v1', JSON.stringify(currentCart));
  updateCartUI();
  showToast("Añadido a la selección");
}

function updateCartUI() {
  const total = currentCart.reduce((s, i) => s + i.qty, 0);
  DOM.count.textContent = total;
  DOM.count.style.display = total > 0 ? 'inline' : 'none';

  if (currentCart.length === 0) {
    DOM.cartBody.innerHTML = '<p class="empty-msg">Tu selección está vacía.</p>';
    DOM.cartFooter.style.display = 'none';
    return;
  }
  DOM.cartFooter.style.display = 'block';
  let subtotal = 0;
  DOM.cartBody.innerHTML = currentCart.map(item => {
    const p = allProducts.find(x => x.id === item.id);
    if (!p) return '';
    subtotal += p.price * item.qty;
    return `
      <div class="cart-item">
        <img src="${p.image}" alt="${p.name}">
        <div class="cart-item-info">
          <h4>${p.name}</h4>
          <p>${formatMoney(p.price)}</p>
          <div class="cart-item-controls">
            <button class="qty-btn" data-id="${p.id}" data-delta="-1">−</button>
            <span>${item.qty}</span>
            <button class="qty-btn" data-id="${p.id}" data-delta="1">+</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
  DOM.cartSubtotal.textContent = formatMoney(subtotal);
}

function toggleCart(open) {
  DOM.cartDrawer.classList.toggle('active', open);
  DOM.overlay.classList.toggle('active', open);
  document.body.style.overflow = open ? 'hidden' : '';
}

function openModal(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p) return;
  DOM.modalBody.innerHTML = `
    <div class="modal-product-content">
      <img src="${p.image}" alt="${p.name}">
      <div class="modal-info">
        <h2>${p.name}</h2>
        <p class="precio">${formatMoney(p.price)}</p>
        <p class="product-desc">${p.description}</p>
        <button class="btn-checkout" id="modal-add-btn" data-id="${p.id}">Añadir a la selección</button>
      </div>
    </div>
  `;
  DOM.modal.classList.add('active');
  DOM.overlay.classList.add('active');
  document.body.style.overflow = 'hidden';

  document.getElementById('modal-add-btn').addEventListener('click', () => {
    addToCart(p.id);
    DOM.modal.classList.remove('active');
    toggleCart(true);
  });
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  DOM.toasts.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

function setupEvents() {
  document.getElementById('cart-btn').addEventListener('click', () => toggleCart(true));
  document.getElementById('close-cart-btn').addEventListener('click', () => toggleCart(false));
  DOM.overlay.addEventListener('click', () => { toggleCart(false); DOM.modal.classList.remove('active'); document.body.style.overflow = ''; });

  DOM.grid.addEventListener('click', (e) => {
    const card = e.target.closest('.tarjeta-producto');
    if (card) openModal(card.dataset.id);
  });

  DOM.chips.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
      currentFilters.category = e.target.dataset.cat;
      renderChips();
      renderGrid();
    }
  });

  DOM.searchInput.addEventListener('input', (e) => { currentFilters.search = e.target.value; renderGrid(); });
  DOM.sortSelect.addEventListener('change', (e) => { currentFilters.sort = e.target.value; renderGrid(); });

  DOM.cartBody.addEventListener('click', (e) => {
    if (e.target.classList.contains('qty-btn')) {
      const id = e.target.dataset.id;
      const delta = parseInt(e.target.dataset.delta);
      const item = currentCart.find(i => i.id === id);
      const p = allProducts.find(x => x.id === id);
      if (item && p) {
        const newQty = item.qty + delta;
        if (newQty <= 0) currentCart = currentCart.filter(i => i.id !== id);
        else if (newQty <= p.stock) item.qty = newQty;
        else return showToast("Límite alcanzado");
        localStorage.setItem('skinbri_cart_v1', JSON.stringify(currentCart));
        updateCartUI();
      }
    }
  });

  document.getElementById('checkout-btn').addEventListener('click', () => {
    if (currentCart.length === 0) return;
    let msg = `Hola ${CONFIG.storeName}, quiero pedir:\n\n`;
    let total = 0;
    currentCart.forEach(i => {
      const p = allProducts.find(x => x.id === i.id);
      if (p) { const s = p.price * i.qty; total += s; msg += `• ${i.qty}x ${p.name} — ${formatMoney(s)}\n`; }
    });
    msg += `\nTotal: ${formatMoney(total)}`;
    window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  });
}

document.addEventListener('DOMContentLoaded', init);