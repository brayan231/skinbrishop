/* ========================================================================
   SkinBri Shop — script.js (versión depurada)
   - Una sola definición de cada función
   - Sin claves API dentro del código (se piden una vez y quedan en localStorage)
   - Fechas leídas siempre como dd/mm/yyyy (o ISO) con parseDate()
   - Política de stock: se descuenta UNA vez, al registrar la venta (incluye separaciones)
     y se devuelve al eliminar/cancelar la venta
   ======================================================================== */

// === VARIABLES GLOBALES ===
let currentSaleItems = [];
let editingProductId = null;
let editingClientId = null;
let editingCategoryId = null;
let currentSaleId = null;
let selectedPaymentMethod = 'efectivo';
let isPartialPayment = false;
let selectedProducts = [];
let currentDiscount = null;
let allProducts = [];
let selectedProductForCart = null;
let currentPendingSale = null;
let currentShipping = null;
let currentProductImage = null;

// === CONFIGURACIÓN API RENIEC (el token NO está en el código) ===
const API_CONFIG = { baseUrl: 'https://apiperu.dev/api' };

function getSecret(storageKey, promptText) {
    let v = localStorage.getItem(storageKey);
    if (!v) {
        v = (prompt(promptText) || '').trim();
        if (v) localStorage.setItem(storageKey, v);
    }
    return v || '';
}

function getApiToken() {
    return getSecret('vsb-api-token', 'Pega tu token de apiperu.dev (se guarda solo en este navegador):');
}

// La configuración de Firebase vive en firebase-config.js (variable firebaseConfig)
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// === UTILIDADES ===
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
const money = (n) => (Number(n) || 0).toFixed(2);
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const pad = (id) => String(id).padStart(4, '0');
const todayStr = () => new Date().toLocaleDateString('es-PE');
const nowTimeStr = () => new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dateDesc = (a, b) => ((parseDate(b.date) || 0) - (parseDate(a.date) || 0)) || ((b.id || 0) - (a.id || 0));

// Lee "dd/mm/yyyy" (es-PE) o "yyyy-mm-dd" (input date / ISO) SIN confundir día y mes
function parseDate(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(s);
    return isNaN(d) ? null : d;
}

function sameDay(a, b) {
    return !!a && !!b && a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

async function ensurePdfLibs() {
    if (typeof html2canvas === 'undefined') {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    }
    if (!window.jspdf) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    }
}

// Selector que tolera ids repetidos en el HTML (busca dentro de un contenedor)
function scoped(containerSel, id) {
    return document.querySelector(`${containerSel} #${id}`) || document.getElementById(id);
}

function showAlert(message, type) {
    const kind = type === 'error' ? 'error' : (type === 'info' ? 'info' : 'success');
    const icon = kind === 'success' ? 'check-circle' : (kind === 'info' ? 'info-circle' : 'exclamation-circle');
    const alertEl = document.createElement('div');
    alertEl.className = `alert alert-${kind}`;
    alertEl.innerHTML = `<i class="fas fa-${icon}"></i> ${esc(message)}`;

    const container = document.querySelector('.content-container');
    if (container) container.insertBefore(alertEl, container.firstChild);
    else document.body.appendChild(alertEl);
    setTimeout(() => alertEl.remove(), 4000);
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Descuento del carrito calculado siempre desde el subtotal actual
function computeDiscount(subtotal) {
    if (!currentDiscount || subtotal <= 0) return { value: 0, percentage: 0 };
    let v = currentDiscount.type === 'percentage'
        ? subtotal * (currentDiscount.amount / 100)
        : currentDiscount.amount;
    v = round2(Math.min(v, subtotal));
    return { value: v, percentage: (v / subtotal) * 100 };
}

// === FUNCIONES FIREBASE ===
async function readList(path) {
    const snap = await database.ref(path).once('value');
    const data = snap.val();
    return data ? Object.values(data).filter(Boolean) : [];
}

const getProducts = () => readList('products');
const getClients = () => readList('clients');
const getSales = () => readList('sales');
const getCategories = () => readList('categories');
const getInventoryMovements = () => readList('inventoryMovements');

const saveProducts = (v) => database.ref('products').set(v);
const saveClients = (v) => database.ref('clients').set(v);
const saveSales = (v) => database.ref('sales').set(v);
const saveCategories = (v) => database.ref('categories').set(v);
const saveInventoryMovements = (v) => database.ref('inventoryMovements').set(v);
const saveShippingCities = (v) => database.ref('shippingCities').set(v);

const DEFAULT_CITIES = [
    { id: 1, name: 'Lima', cost: 15.00, time: '2-3 días', active: true },
    { id: 2, name: 'Arequipa', cost: 20.00, time: '3-4 días', active: true },
    { id: 3, name: 'Trujillo', cost: 18.00, time: '3-4 días', active: true },
    { id: 4, name: 'Huancayo', cost: 12.00, time: '1-2 días', active: true }
];

async function getShippingCities() {
    const list = await readList('shippingCities');
    return list.length ? list : DEFAULT_CITIES.map(c => ({ ...c }));
}

// === STOCK (única política: se descuenta al registrar la venta) ===
function applyStockChange(products, items, sign) {
    // sign = -1 descuenta, +1 devuelve
    return products.map(p => {
        const it = items.find(i => i.productId === p.id);
        if (!it) return p;
        const newStock = (Number(p.stock) || 0) + sign * it.quantity;
        if (newStock < 0) {
            throw new Error(`Stock insuficiente para ${p.name}. Stock actual: ${p.stock}, solicitado: ${it.quantity}`);
        }
        return { ...p, stock: newStock };
    });
}

async function restoreStockForSale(sale) {
    if (!sale || !Array.isArray(sale.items)) return;
    const products = await getProducts();
    await saveProducts(applyStockChange(products, sale.items, +1));
}

// === IMÁGENES DE PRODUCTO ===
function previewImage(input) {
    const previewContainer = document.getElementById('image-preview');
    const previewImg = document.getElementById('preview-image');
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];

    if (file.size > 2 * 1024 * 1024) {
        showAlert('❌ La imagen es muy grande. Máximo 2MB permitido.', 'error');
        input.value = '';
        return;
    }
    if (!file.type.match('image.*')) {
        showAlert('❌ Por favor selecciona solo archivos de imagen.', 'error');
        input.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewContainer.style.display = 'block';
        currentProductImage = e.target.result;
    };
    reader.readAsDataURL(file);
}

function removeImage() {
    const input = document.getElementById('product-image-file');
    if (input) input.value = '';
    const pc = document.getElementById('image-preview');
    if (pc) pc.style.display = 'none';
    currentProductImage = null;
}

function setupImagePreview() {
    const imageInput = document.getElementById('product-image');
    const previewContainer = document.getElementById('image-preview');
    const previewImg = document.getElementById('preview-image');
    if (!imageInput || !previewContainer || !previewImg) return;

    imageInput.addEventListener('input', function () {
        if (this.value && this.value.startsWith('http')) {
            previewImg.src = this.value;
            previewContainer.style.display = 'block';
        } else {
            previewContainer.style.display = 'none';
        }
    });
}

// === INICIALIZACIÓN ===
document.addEventListener('DOMContentLoaded', async function () {
    console.log('🚀 Inicializando sistema...');
    try {
        await initializeSystem();
        setupNavigation();
        setupEventListeners();
        setupRealtimeUpdates();
        setupMobileMenu();
        initializePaymentMethods();
        setupNumericInputs();
        loadDiscountReasons();
        setupDNIValidation();
        setupModalEvents();
        setupImagePreview();
        setupReceiptModalESC();
        initializeReportDates();
        initializeDashboardCharts();
        ensurePdfLibs().catch(() => console.warn('No se pudieron precargar las librerías PDF'));
        await loadInitialData();
        console.log('✅ Sistema inicializado correctamente');
    } catch (error) {
        console.error('❌ Error inicializando sistema:', error);
        showAlert('Error al inicializar el sistema: ' + error.message, 'error');
    }
});

async function initializeSystem() {
    try {
        // Solo categorías por defecto (sin productos/clientes de ejemplo)
        const categories = await getCategories();
        if (categories.length === 0) {
            await saveCategories([
                { id: 1, name: 'Skincare', description: 'Cuidado de la piel' },
                { id: 2, name: 'Maquillaje', description: 'Maquillaje y cosméticos' },
                { id: 3, name: 'Cabello', description: 'Cuidado capilar' },
                { id: 4, name: 'Corporal', description: 'Cuidado corporal' },
                { id: 5, name: 'Perfumes', description: 'Fragancias' },
                { id: 6, name: 'Accesorios', description: 'Accesorios de belleza' }
            ]);
        }
        await initializeInventoryModule();
        await initializeShippingModule();
    } catch (error) {
        console.error('Error inicializando sistema:', error);
        showAlert('Error al inicializar el sistema: ' + error.message, 'error');
    }
}

async function initializeInventoryModule() {
    try {
        const snap = await database.ref('inventoryMovements').once('value');
        if (!snap.exists()) await saveInventoryMovements([]);
    } catch (error) {
        console.error('❌ Error inicializando módulo de inventario:', error);
    }
}

async function initializeShippingModule() {
    try {
        const snap = await database.ref('shippingCities').once('value');
        if (!snap.exists()) await saveShippingCities(DEFAULT_CITIES);
    } catch (error) {
        console.error('❌ Error inicializando módulo de envíos:', error);
    }
}

// === GRÁFICOS DEL DASHBOARD ===
function initializeDashboardCharts() {
    if (window.dashboardCharts) return window.dashboardCharts;

    const monthlyEl = document.getElementById('monthly-sales-chart');
    const topEl = document.getElementById('top-products-chart');
    const payEl = document.getElementById('payment-methods-chart');
    if (!monthlyEl || !topEl || !payEl || typeof Chart === 'undefined') return null;

    const bg = ['rgba(155,89,182,0.7)', 'rgba(15,157,138,0.7)', 'rgba(56,150,240,0.7)', 'rgba(241,196,15,0.7)', 'rgba(230,126,34,0.7)'];
    const bd = ['rgba(155,89,182,1)', 'rgba(15,157,138,1)', 'rgba(56,150,240,1)', 'rgba(241,196,15,1)', 'rgba(230,126,34,1)'];

    window.dashboardCharts = {
        monthlySalesChart: new Chart(monthlyEl.getContext('2d'), {
            type: 'line',
            data: {
                labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
                datasets: [{
                    label: 'Ventas Mensuales (S/)',
                    data: new Array(12).fill(0),
                    backgroundColor: 'rgba(15,157,138,0.2)',
                    borderColor: 'rgba(15,157,138,1)',
                    borderWidth: 2,
                    tension: 0.4
                }]
            },
            options: { responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }
        }),
        topProductsChart: new Chart(topEl.getContext('2d'), {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{ label: 'Unidades Vendidas', data: [], backgroundColor: bg, borderColor: bd, borderWidth: 1 }]
            },
            options: { responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }
        }),
        paymentMethodsChart: new Chart(payEl.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Efectivo', 'Tarjeta', 'Transferencia', 'Yape/Plin'],
                datasets: [{
                    data: [0, 0, 0, 0],
                    backgroundColor: ['rgba(56,150,240,0.7)', 'rgba(15,157,138,0.7)', 'rgba(155,89,182,0.7)', 'rgba(241,196,15,0.7)'],
                    borderColor: ['rgba(56,150,240,1)', 'rgba(15,157,138,1)', 'rgba(155,89,182,1)', 'rgba(241,196,15,1)'],
                    borderWidth: 1
                }]
            },
            options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        })
    };
    return window.dashboardCharts;
}

function updateDashboardCharts(sales, products) {
    const charts = window.dashboardCharts || initializeDashboardCharts();
    if (!charts) return;

    charts.monthlySalesChart.data.datasets[0].data = calculateMonthlySales(sales);
    charts.monthlySalesChart.update();

    const top = calculateTopProducts(sales);
    charts.topProductsChart.data.labels = top.labels;
    charts.topProductsChart.data.datasets[0].data = top.data;
    charts.topProductsChart.update();

    charts.paymentMethodsChart.data.datasets[0].data = calculatePaymentMethods(sales).data;
    charts.paymentMethodsChart.update();
}

function calculateMonthlySales(sales) {
    const monthly = new Array(12).fill(0);
    const year = new Date().getFullYear();
    sales.forEach(sale => {
        const d = parseDate(sale.date);
        if (d && d.getFullYear() === year) monthly[d.getMonth()] += parseFloat(sale.total) || 0;
    });
    return monthly;
}

function calculateTopProducts(sales) {
    const map = {};
    sales.forEach(sale => (sale.items || []).forEach(item => {
        if (!map[item.productId]) map[item.productId] = { name: item.name, quantity: 0 };
        map[item.productId].quantity += parseInt(item.quantity) || 0;
    }));
    const sorted = Object.values(map).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
    return { labels: sorted.map(p => p.name), data: sorted.map(p => p.quantity) };
}

function calculatePaymentMethods(sales) {
    const m = { efectivo: 0, tarjeta: 0, transferencia: 0, yape: 0 };
    sales.forEach(sale => {
        const method = Object.prototype.hasOwnProperty.call(m, sale.paymentMethod) ? sale.paymentMethod : 'efectivo';
        m[method] += parseFloat(sale.total) || 0;
    });
    return { data: [m.efectivo, m.tarjeta, m.transferencia, m.yape] };
}

// === CONFIGURACIÓN DE EVENTOS / NAVEGACIÓN ===
function setupEventListeners() {
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    bind('add-product-btn', showProductForm);
    bind('add-client-btn', showClientForm);
    bind('add-category-btn', showCategoryForm);
    bind('clear-sale', clearCurrentSale);
    bind('add-selected-product', addSelectedProductToCart);
}

function setupModalEvents() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function (e) { if (e.target === this) this.style.display = 'none'; });
    });
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function () {
            const m = this.closest('.modal');
            if (m) m.style.display = 'none';
        });
    });
}

// Para modales creados dinámicamente (se enlaza una sola vez por modal)
function setupModalClose(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal || modal.dataset.closeBound) return;
    modal.dataset.closeBound = '1';
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    modal.querySelectorAll('.close-modal').forEach(btn =>
        btn.addEventListener('click', () => { modal.style.display = 'none'; }));
}

function setupNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function (e) {
            const section = this.getAttribute('data-section');
            if (!section) return; // enlace externo: navega normal
            e.preventDefault();
            showSection(section);
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            this.classList.add('active');
            const pageTitle = document.querySelector('.page-title h1');
            const linkText = this.querySelector('span');
            if (pageTitle && linkText) pageTitle.textContent = linkText.textContent;
        });
    });
}

function showSection(section) {
    document.querySelectorAll('.section').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(section + '-section');
    if (target) target.classList.remove('hidden');

    switch (section) {
        case 'dashboard': updateDashboardStats(); loadPendingSalesDashboard(); break;
        case 'sales': populateSaleSelects(); loadProductsGrid(); break;
        case 'products': loadProductsTable(); loadProductsGrid(); break;
        case 'clients': loadClientsTable(); break;
        case 'categories': loadCategoriesTable(); break;
        case 'inventory': loadInventoryData(); break;
        case 'pending-sales': loadPendingSalesSection(); break;
        case 'shipping': loadShippingSection(); break;
        case 'reports': loadReportsSection(); break;
    }
}

function setupMobileMenu() {
    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!menuToggle || !sidebar || !overlay) return;

    const closeSidebar = () => {
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    };
    menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.style.overflow = sidebar.classList.contains('active') ? 'hidden' : '';
    });
    overlay.addEventListener('click', closeSidebar);
    document.querySelectorAll('.nav-link').forEach(link =>
        link.addEventListener('click', () => { if (window.innerWidth <= 1024) closeSidebar(); }));
    window.addEventListener('resize', () => { if (window.innerWidth > 1024) closeSidebar(); });
}

async function loadInitialData() {
    await loadProductsTable();
    await loadProductsGrid();
    await loadClientsTable();
    await loadSalesHistory();
    await populateSaleSelects();
    await loadRecentSales();
    await loadCategories();
    await updateDashboardStats();
    await updateAllBadges();
}

// Una sola definición: refresca todo lo que depende de cada nodo (con debounce)
function setupRealtimeUpdates() {
    database.ref('products').on('value', debounce(() => {
        loadProductsTable();
        loadProductsGrid();
        populateSaleSelects();
        updateDashboardStats();
    }, 300));

    database.ref('clients').on('value', debounce(() => {
        loadClientsTable();
        populateSaleSelects();
        updateDashboardStats();
    }, 300));

    database.ref('sales').on('value', debounce(() => {
        loadSalesHistory();
        loadRecentSales();
        updateDashboardStats();
        updateAllBadges();
    }, 300));
}

function setupNumericInputs() {
    document.querySelectorAll('input[type="number"]').forEach(input => {
        input.addEventListener('keypress', function (e) {
            if (!/[0-9.]/.test(e.key)) e.preventDefault();
        });
    });
}

// === FUNCIONES DE PRODUCTOS ===
async function loadProductsTable() {
    const products = await getProducts();
    const tbody = document.getElementById('products-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-box-open"></i><p>No hay productos</p></td></tr>';
        return;
    }

    products.forEach(product => {
        const stock = Number(product.stock) || 0;
        const min = Number(product.minStock) || 5;
        const statusClass = stock === 0 ? 'badge-danger' : stock <= min ? 'badge-warning' : 'badge-success';
        const statusText = stock === 0 ? 'Sin Stock' : stock <= min ? 'Bajo' : 'Disponible';
        const imageHTML = product.image
            ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" class="product-table-image" onerror="this.style.display='none'">`
            : `<div class="product-table-icon"><i class="fas fa-box"></i></div>`;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><div class="product-image-cell">${imageHTML}</div></td>
            <td>${product.id}</td>
            <td>${esc(product.name)}</td>
            <td>${esc(product.category)}</td>
            <td>S/${money(product.price)}</td>
            <td>${stock}</td>
            <td><span class="badge ${statusClass}">${statusText}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="editProduct(${product.id})"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-danger btn-sm" onclick="deleteProduct(${product.id})"><i class="fas fa-trash"></i></button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

async function loadProductsGrid() {
    const products = await getProducts();
    allProducts = products;
    const grid = document.getElementById('products-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (products.length === 0) {
        grid.innerHTML = '<div class="empty-state"><i class="fas fa-box-open"></i><p>No hay productos disponibles</p></div>';
        return;
    }

    products.filter(p => (Number(p.stock) || 0) > 0).forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.setAttribute('data-product-id', product.id);
        card.setAttribute('data-product-name', (product.name || '').toLowerCase());
        card.setAttribute('data-product-category', (product.category || '').toLowerCase());

        const imageHTML = product.image
            ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" onerror="this.style.display='none'">`
            : `<div class="product-image-placeholder"><i class="fas fa-box"></i></div>`;

        card.innerHTML = `
            <div class="product-card-inner">
                <div class="product-image">${imageHTML}</div>
                <div class="product-info">
                    <h4 class="product-name">${esc(product.name)}</h4>
                    <p class="product-category">${esc(product.category)}</p>
                    <p class="product-price">S/${money(product.price)}</p>
                    <p class="product-stock">Stock: ${product.stock}</p>
                </div>
                <button class="btn btn-primary btn-sm add-to-cart-btn" onclick="selectProductForCart(${product.id})">
                    <i class="fas fa-cart-plus"></i> Agregar
                </button>
            </div>`;
        grid.appendChild(card);
    });
}

function filterProducts() {
    const term = (document.getElementById('product-search-input')?.value || '').toLowerCase();
    document.querySelectorAll('.product-card').forEach(card => {
        const name = card.getAttribute('data-product-name') || '';
        const cat = card.getAttribute('data-product-category') || '';
        card.style.display = (name.includes(term) || cat.includes(term)) ? 'block' : 'none';
    });
}

/* ===== Campos extra del producto (marca, modelo, piel, preventa, etc.) ===== */
const EXTRA_FIELDS = {
    brand: 'product-brand', model: 'product-model', skin: 'product-skin', volume: 'product-volume',
    concern: 'product-concern', saleType: 'product-sale-type', oldPrice: 'product-old-price',
    preorderEta: 'product-preorder-eta', preorderNote: 'product-preorder-note',
    ingredients: 'product-ingredients', usage: 'product-usage', tiktok: 'product-tiktok'
};

function togglePreorder() {
    const tipo = (document.getElementById('product-sale-type') || {}).value;
    const pre = tipo === 'preorder';
    ['product-preorder-eta-wrap', 'product-preorder-note-wrap'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = pre ? '' : 'none';
    });
    const lbl = document.getElementById('product-stock-label');
    if (lbl) lbl.textContent = pre ? 'Cupos disponibles' : 'Stock';
}

function resetExtraFields() {
    Object.values(EXTRA_FIELDS).forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = id === 'product-skin' ? 'Todas' : id === 'product-sale-type' ? 'stock' : '';
    });
    togglePreorder();
}

function fillExtraFields(p) {
    Object.entries(EXTRA_FIELDS).forEach(([key, id]) => {
        const el = document.getElementById(id);
        if (!el) return;
        let v = p[key];
        if (key === 'skin') v = v || 'Todas';
        if (key === 'saleType') v = v || 'stock';
        el.value = v ?? '';
    });
    togglePreorder();
}

function readExtraFields() {
    const g = id => (document.getElementById(id)?.value || '').trim();
    return {
        brand: g('product-brand'),
        model: g('product-model'),
        skin: g('product-skin') || 'Todas',
        volume: g('product-volume'),
        concern: g('product-concern'),
        saleType: g('product-sale-type') || 'stock',
        oldPrice: parseFloat(g('product-old-price')) || 0,
        preorderEta: g('product-preorder-eta'),
        preorderNote: g('product-preorder-note'),
        ingredients: g('product-ingredients'),
        usage: g('product-usage'),
        tiktok: g('product-tiktok')
    };
}

function showProductForm() {
    document.getElementById('product-form-title').textContent = 'Agregar Producto';
    document.getElementById('product-name').value = '';
    document.getElementById('product-category').value = '';
    document.getElementById('product-price').value = '';
    document.getElementById('product-stock').value = '0';
    document.getElementById('product-cost').value = '';
    document.getElementById('product-min-stock').value = '5';
    document.getElementById('product-description').value = '';
    resetExtraFields();
    const fileInput = document.getElementById('product-image-file');
    if (fileInput) fileInput.value = '';
    document.getElementById('product-modal').style.display = 'flex';
    editingProductId = null;
    currentProductImage = null;
    window.__iaExtras = null;
    document.getElementById('image-preview').style.display = 'none';
    loadCategoriesIntoSelect('product-category');
}

function hideProductForm() {
    document.getElementById('product-modal').style.display = 'none';
    editingProductId = null;
    window.__iaExtras = null;
}

async function saveProduct() {
    const products = await getProducts();
    const name = document.getElementById('product-name').value.trim();
    const category = document.getElementById('product-category').value;
    const price = parseFloat(document.getElementById('product-price').value);
    const stock = parseInt(document.getElementById('product-stock').value);
    const cost = parseFloat(document.getElementById('product-cost').value) || 0;
    const minStock = parseInt(document.getElementById('product-min-stock').value) || 5;
    const description = document.getElementById('product-description').value.trim();

    if (!name) return showAlert('El nombre del producto es obligatorio', 'error');
    if (!category) return showAlert('La categoría es obligatoria', 'error');
    if (!(price > 0)) return showAlert('El precio debe ser mayor a 0', 'error');
    if (isNaN(stock) || stock < 0) return showAlert('El stock no puede ser negativo', 'error');

    const extra = readExtraFields();
    if (!extra.brand) return showAlert('La marca es obligatoria', 'error');
    if (extra.oldPrice && extra.oldPrice <= price) return showAlert('El precio anterior debe ser mayor al precio actual (o déjalo vacío)', 'error');
    if (extra.tiktok && !/^https?:\/\//i.test(extra.tiktok)) return showAlert('El enlace de TikTok debe empezar con https://', 'error');

    const productData = { name, category, price, stock, cost, minStock, description, ...extra };
    if (currentProductImage) productData.image = currentProductImage;

    if (editingProductId) {
        const index = products.findIndex(p => p.id === editingProductId);
        if (index === -1) return showAlert('Producto no encontrado', 'error');
        if (!currentProductImage && products[index].image) productData.image = products[index].image;
        products[index] = { ...products[index], ...productData };
    } else {
        const newId = products.length > 0 ? Math.max(...products.map(p => p.id)) + 1 : 1;
        products.push({ id: newId, ...productData });
    }

    await saveProducts(products);
    window.__iaExtras = null;
    hideProductForm();
    showAlert('Producto guardado correctamente', 'success');
}

async function editProduct(id) {
    const products = await getProducts();
    const product = products.find(p => p.id === id);
    if (!product) return;

    document.getElementById('product-name').value = product.name || '';
    document.getElementById('product-category').value = product.category || '';
    document.getElementById('product-price').value = product.price ?? '';
    document.getElementById('product-stock').value = product.stock ?? 0;
    document.getElementById('product-cost').value = product.cost ?? '';
    document.getElementById('product-min-stock').value = product.minStock ?? 5;
    document.getElementById('product-description').value = product.description || '';
    fillExtraFields(product);
    document.getElementById('product-form-title').textContent = 'Editar Producto';
    document.getElementById('product-modal').style.display = 'flex';
    editingProductId = id;
    window.__iaExtras = null;
    currentProductImage = null;

    if (product.image) {
        document.getElementById('preview-image').src = product.image;
        document.getElementById('image-preview').style.display = 'block';
        currentProductImage = product.image;
    } else {
        document.getElementById('image-preview').style.display = 'none';
    }
    loadCategoriesIntoSelect('product-category');
}

async function deleteProduct(id) {
    const products = await getProducts();
    const product = products.find(p => p.id === id);
    if (!product) return;
    if (!confirm(`¿Está seguro de eliminar el producto "${product.name}"?`)) return;

    await saveProducts(products.filter(p => p.id !== id));
    showAlert('Producto eliminado correctamente', 'success');
}

// === FUNCIONES DE CLIENTES ===
function showClientForm() {
    document.getElementById('client-form-title').textContent = 'Agregar Cliente';
    document.getElementById('client-dni').value = '';
    document.getElementById('client-name').value = '';
    document.getElementById('client-name').setAttribute('readonly', 'true');
    document.getElementById('client-email').value = '';
    document.getElementById('client-phone').value = '';
    document.getElementById('client-address').value = '';
    document.getElementById('client-type').value = 'regular';
    document.getElementById('client-modal').style.display = 'flex';
    editingClientId = null;
    setTimeout(() => document.getElementById('client-dni').focus(), 100);
}

function hideClientForm() {
    document.getElementById('client-modal').style.display = 'none';
    editingClientId = null;
}

async function saveClient() {
    const clients = await getClients();
    const dni = document.getElementById('client-dni').value.trim();
    const name = document.getElementById('client-name').value.trim();
    const email = document.getElementById('client-email').value.trim();
    const phone = document.getElementById('client-phone').value.trim();
    const address = document.getElementById('client-address').value.trim();
    const type = document.getElementById('client-type').value;

    if (!dni || dni.length !== 8) return showAlert('Ingrese un DNI válido de 8 dígitos', 'error');
    if (!name) {
        showAlert('El nombre es obligatorio', 'error');
        document.getElementById('client-name').focus();
        return;
    }
    if (clients.some(c => c.dni === dni && c.id !== editingClientId)) {
        return showAlert('Ya existe un cliente con este DNI', 'error');
    }
    if (email && !isValidEmail(email)) {
        showAlert('Ingrese un email válido', 'error');
        document.getElementById('client-email').focus();
        return;
    }

    if (editingClientId) {
        const index = clients.findIndex(c => c.id === editingClientId);
        if (index === -1) return showAlert('Cliente no encontrado', 'error');
        clients[index] = { ...clients[index], dni, name, email, phone, address, type };
    } else {
        const newId = clients.length > 0 ? Math.max(...clients.map(c => c.id)) + 1 : 1;
        clients.push({ id: newId, dni, name, email, phone, address, type });
    }

    await saveClients(clients);
    hideClientForm();
    showAlert('Cliente guardado correctamente', 'success');
}

async function editClient(id) {
    const clients = await getClients();
    const client = clients.find(c => c.id === id);
    if (!client) return;
    document.getElementById('client-dni').value = client.dni || '';
    document.getElementById('client-name').value = client.name || '';
    document.getElementById('client-name').removeAttribute('readonly');
    document.getElementById('client-email').value = client.email || '';
    document.getElementById('client-phone').value = client.phone || '';
    document.getElementById('client-address').value = client.address || '';
    document.getElementById('client-type').value = client.type || 'regular';
    document.getElementById('client-form-title').textContent = 'Editar Cliente';
    document.getElementById('client-modal').style.display = 'flex';
    editingClientId = id;
}

async function deleteClient(id) {
    const clients = await getClients();
    const sales = await getSales();
    const client = clients.find(c => c.id === id);
    if (!client) return;

    if (sales.some(s => s.clientId === id)) {
        return showAlert('No se puede eliminar el cliente porque tiene ventas asociadas', 'error');
    }
    if (!confirm(`¿Está seguro de eliminar al cliente "${client.name}"?`)) return;

    await saveClients(clients.filter(c => c.id !== id));
    showAlert('Cliente eliminado correctamente', 'success');
}

async function loadClientsTable() {
    const clients = await getClients();
    const tbody = document.getElementById('clients-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (clients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-users"></i><p>No hay clientes</p></td></tr>';
        return;
    }

    clients.forEach(client => {
        const typeClass = client.type === 'premium' ? 'badge-success' : client.type === 'corporativo' ? 'badge-info' : 'badge-primary';
        const typeText = client.type === 'premium' ? 'Premium' : client.type === 'corporativo' ? 'Corporativo' : 'Regular';
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${client.id}</td>
            <td>${esc(client.dni || 'N/A')}</td>
            <td>${esc(client.name)}</td>
            <td>${esc(client.email || 'N/A')}</td>
            <td>${esc(client.phone || 'N/A')}</td>
            <td><span class="badge ${typeClass}">${typeText}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="editClient(${client.id})"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-danger btn-sm" onclick="deleteClient(${client.id})"><i class="fas fa-trash"></i></button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

// === BÚSQUEDA DNI (RENIEC) ===
async function searchDNI() {
    const dni = document.getElementById('client-dni').value.trim();
    const searchBtn = document.getElementById('search-dni-btn');

    if (dni.length !== 8) return showAlert('Ingrese un DNI válido de 8 dígitos', 'error');

    const token = getApiToken();
    if (!token) return showAlert('Necesitas el token de apiperu.dev para buscar por DNI', 'error');

    searchBtn.disabled = true;
    searchBtn.innerHTML = '<div class="spinner"></div> Buscando...';

    try {
        const response = await fetch(`${API_CONFIG.baseUrl}/dni/${dni}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

        const data = await response.json();
        if (data.success) {
            const fullName = `${data.data.nombres} ${data.data.apellido_paterno} ${data.data.apellido_materno}`;
            document.getElementById('client-name').value = fullName.trim();
            document.getElementById('client-name').removeAttribute('readonly');
            showAlert('✓ Datos encontrados exitosamente', 'success');
        } else {
            throw new Error(data.message || 'DNI no encontrado');
        }
    } catch (error) {
        console.error('Error al buscar DNI:', error);
        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            localStorage.removeItem('vsb-api-token');
            showAlert('❌ Token inválido o expirado. Te lo pediré de nuevo.', 'error');
        } else if (error.message.includes('404') || error.message.includes('No encontrado')) {
            showAlert('❌ DNI no encontrado en RENIEC', 'error');
        } else if (error.message.includes('429')) {
            showAlert('⚠️ Límite de consultas excedido', 'error');
        } else {
            showAlert('❌ Error: ' + error.message, 'error');
        }
        document.getElementById('client-name').removeAttribute('readonly');
        document.getElementById('client-name').focus();
    } finally {
        searchBtn.disabled = false;
        searchBtn.innerHTML = '<i class="fas fa-search"></i> Buscar';
    }
}

function setupDNIValidation() {
    const dniInput = document.getElementById('client-dni');
    const searchBtn = document.getElementById('search-dni-btn');
    if (!dniInput || !searchBtn) return;

    dniInput.addEventListener('input', function (e) {
        e.target.value = e.target.value.replace(/\D/g, '').substring(0, 8);
        searchBtn.disabled = e.target.value.length !== 8;
        const nameEl = document.getElementById('client-name');
        if (nameEl.value && !editingClientId) {
            nameEl.value = '';
            nameEl.setAttribute('readonly', 'true');
        }
    });
    dniInput.addEventListener('keypress', function (e) {
        if (e.key === 'Enter' && this.value.length === 8) searchDNI();
    });
}

// === FUNCIONES DE CATEGORÍAS ===
async function loadCategoriesTable() {
    const categories = await getCategories();
    const products = await getProducts();
    const tbody = document.getElementById('categories-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (categories.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="fas fa-tags"></i><p>No hay categorías registradas</p></td></tr>';
        return;
    }

    categories.forEach(category => {
        const count = products.filter(p => p.category === category.name).length;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${category.id}</td>
            <td><strong>${esc(category.name)}</strong></td>
            <td>${esc(category.description || 'Sin descripción')}</td>
            <td><span class="badge badge-info">${count} productos</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="editCategory(${category.id})"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-danger btn-sm" onclick="deleteCategory(${category.id})"><i class="fas fa-trash"></i></button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

function showCategoryForm() {
    document.getElementById('category-form-title').textContent = 'Agregar Categoría';
    document.getElementById('category-name').value = '';
    document.getElementById('category-description').value = '';
    document.getElementById('category-modal').style.display = 'flex';
    editingCategoryId = null;
    setTimeout(() => document.getElementById('category-name').focus(), 100);
}

function hideCategoryForm() {
    document.getElementById('category-modal').style.display = 'none';
    editingCategoryId = null;
}

async function saveCategory() {
    const categories = await getCategories();
    const name = document.getElementById('category-name').value.trim();
    const description = document.getElementById('category-description').value.trim();

    if (!name) return showAlert('El nombre de la categoría es obligatorio', 'error');

    const duplicate = categories.find(c => c.name.toLowerCase() === name.toLowerCase() && c.id !== editingCategoryId);
    if (duplicate) return showAlert('Ya existe una categoría con este nombre', 'error');

    if (editingCategoryId) {
        const index = categories.findIndex(c => c.id === editingCategoryId);
        if (index === -1) return showAlert('Categoría no encontrada', 'error');
        const oldName = categories[index].name;
        categories[index] = { ...categories[index], name, description };

        const products = await getProducts();
        await saveProducts(products.map(p => p.category === oldName ? { ...p, category: name } : p));
        await saveCategories(categories);
        showAlert('✅ Categoría actualizada correctamente', 'success');
    } else {
        const newId = categories.length > 0 ? Math.max(...categories.map(c => c.id)) + 1 : 1;
        categories.push({ id: newId, name, description });
        await saveCategories(categories);
        showAlert('✅ Categoría guardada correctamente', 'success');
    }

    hideCategoryForm();
    loadCategoriesTable();
    loadCategoriesIntoSelect('product-category');
}

async function editCategory(id) {
    const categories = await getCategories();
    const category = categories.find(c => c.id === id);
    if (!category) return;
    document.getElementById('category-name').value = category.name;
    document.getElementById('category-description').value = category.description || '';
    document.getElementById('category-form-title').textContent = 'Editar Categoría';
    document.getElementById('category-modal').style.display = 'flex';
    editingCategoryId = id;
    setTimeout(() => document.getElementById('category-name').focus(), 100);
}

async function deleteCategory(id) {
    const categories = await getCategories();
    const products = await getProducts();
    const category = categories.find(c => c.id === id);
    if (!category) return;

    const used = products.filter(p => p.category === category.name).length;
    if (used > 0) {
        return showAlert(`❌ No se puede eliminar la categoría "${category.name}" porque tiene ${used} producto(s) asociado(s)`, 'error');
    }
    if (!confirm(`¿Está seguro de eliminar la categoría "${category.name}"?`)) return;

    await saveCategories(categories.filter(c => c.id !== id));
    showAlert('✅ Categoría eliminada correctamente', 'success');
    loadCategoriesTable();
    loadCategoriesIntoSelect('product-category');
}

async function loadCategories() {
    loadCategoriesIntoSelect('product-category');
    await loadCategoriesTable();
}

function loadCategoriesIntoSelect(selectId) {
    getCategories().then(categories => {
        const select = document.getElementById(selectId);
        if (!select) return;
        const currentValue = select.value;
        select.innerHTML = '<option value="">Seleccione categoría</option>';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.name;
            option.textContent = category.name;
            select.appendChild(option);
        });
        if (currentValue) select.value = currentValue;
    });
}

// === CARRITO DE VENTAS ===
async function populateSaleSelects() {
    const clients = await getClients();
    const clientSelect = document.getElementById('sale-client');
    if (!clientSelect) return;

    const previous = clientSelect.value; // no perder la selección cuando Firebase refresca
    clientSelect.innerHTML = '<option value="">Seleccione un cliente</option>';
    clients.forEach(client => {
        const opt = document.createElement('option');
        opt.value = client.id;
        opt.textContent = `${client.name} - ${client.dni || ''}`;
        clientSelect.appendChild(opt);
    });
    if (previous) clientSelect.value = previous;
}

function selectProductForCart(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;
    selectedProductForCart = product;

    document.getElementById('quantity-controls').classList.remove('hidden');
    document.getElementById('selected-product-name').textContent = product.name;
    document.getElementById('selected-product-price').textContent = `S/${money(product.price)}`;
    document.getElementById('selected-product-stock').textContent = `Stock disponible: ${product.stock}`;
    document.getElementById('visual-sale-quantity').value = 1;
    document.getElementById('quantity-controls').scrollIntoView({ behavior: 'smooth' });
}

function adjustQuantity(change) {
    const input = document.getElementById('visual-sale-quantity');
    let quantity = (parseInt(input.value) || 1) + change;
    if (quantity < 1) quantity = 1;
    if (selectedProductForCart && quantity > selectedProductForCart.stock) {
        quantity = selectedProductForCart.stock;
        showAlert(`No hay suficiente stock. Máximo disponible: ${selectedProductForCart.stock} unidades`, 'error');
    }
    input.value = quantity;
}

function addSelectedProductToCart() {
    if (!selectedProductForCart) return showAlert('❌ No hay producto seleccionado', 'error');

    const quantity = parseInt(document.getElementById('visual-sale-quantity').value) || 1;
    if (quantity <= 0) return showAlert('❌ La cantidad debe ser mayor a 0', 'error');
    if (quantity > selectedProductForCart.stock) {
        return showAlert(`❌ Stock insuficiente. Solo hay ${selectedProductForCart.stock} unidades disponibles`, 'error');
    }

    const idx = currentSaleItems.findIndex(i => i.productId === selectedProductForCart.id);
    if (idx !== -1) {
        const newQty = currentSaleItems[idx].quantity + quantity;
        if (newQty > selectedProductForCart.stock) {
            return showAlert(`❌ No hay suficiente stock. Máximo disponible: ${selectedProductForCart.stock} unidades`, 'error');
        }
        currentSaleItems[idx].quantity = newQty;
    } else {
        currentSaleItems.push({
            productId: selectedProductForCart.id,
            name: selectedProductForCart.name,
            price: selectedProductForCart.price,
            quantity
        });
    }

    const name = selectedProductForCart.name;
    updateCartDisplay();
    updateSaleTotals();
    if (isPartialPayment) updateProductSelectionList();
    showAlert(`✅ ${name} agregado al carrito`, 'success');
    document.getElementById('quantity-controls').classList.add('hidden');
    selectedProductForCart = null;
}

function quickAddProduct() {
    if (selectedProductForCart) addSelectedProductToCart();
    else showAlert('❌ Primero seleccione un producto', 'error');
}

function updateCartDisplay() {
    const cartItems = document.getElementById('cart-items');
    const emptyCart = document.getElementById('empty-cart');
    if (!cartItems || !emptyCart) return;

    if (currentSaleItems.length === 0) {
        cartItems.innerHTML = '';
        emptyCart.classList.remove('hidden');
        return;
    }

    emptyCart.classList.add('hidden');
    cartItems.innerHTML = '';
    currentSaleItems.forEach((item, index) => {
        const el = document.createElement('div');
        el.className = 'cart-item';
        el.innerHTML = `
            <div class="cart-item-info">
                <div class="cart-item-image"><i class="fas fa-box"></i></div>
                <div class="cart-item-details">
                    <h5>${esc(item.name)}</h5>
                    <p>S/${money(item.price)} x ${item.quantity} = S/${money(item.price * item.quantity)}</p>
                </div>
            </div>
            <div class="cart-item-actions">
                <div class="cart-item-quantity">
                    <button class="quantity-btn" onclick="updateCartItemQuantity(${index}, -1)"><i class="fas fa-minus"></i></button>
                    <span class="quantity-display">${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateCartItemQuantity(${index}, 1)"><i class="fas fa-plus"></i></button>
                </div>
                <button class="btn btn-danger btn-sm" onclick="removeFromCart(${index})"><i class="fas fa-trash"></i></button>
            </div>`;
        cartItems.appendChild(el);
    });
}

function updateCartItemQuantity(index, change) {
    const item = currentSaleItems[index];
    if (!item) return;
    const product = allProducts.find(p => p.id === item.productId);
    if (!product) return;

    const newQty = item.quantity + change;
    if (newQty < 1) return removeFromCart(index);
    if (newQty > product.stock) {
        return showAlert(`❌ No hay suficiente stock. Máximo disponible: ${product.stock} unidades`, 'error');
    }
    item.quantity = newQty;
    updateCartDisplay();
    updateSaleTotals();
    if (isPartialPayment) updateProductSelectionList();
}

function removeFromCart(index) {
    currentSaleItems.splice(index, 1);
    updateCartDisplay();
    updateSaleTotals();
    if (isPartialPayment) updateProductSelectionList();
    showAlert('Producto removido del carrito', 'success');
}

function updateSaleTotals() {
    const subtotal = currentSaleItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const d = computeDiscount(subtotal);
    const total = subtotal - d.value;

    setText('sale-subtotal', money(subtotal));
    setText('sale-total', money(total));

    const discountRow = document.querySelector('.discount-row');
    if (discountRow) {
        if (currentDiscount && d.value > 0) {
            discountRow.style.display = 'flex';
            setText('sale-discount', money(d.value));
        } else {
            discountRow.style.display = 'none';
        }
    }
    updatePaymentCalculations();
}

// === PAGOS ===
function initializePaymentMethods() {
    selectPaymentMethod('efectivo');
    document.querySelectorAll('.payment-method').forEach(method => {
        method.addEventListener('click', function () {
            selectPaymentMethod(this.getAttribute('data-method'));
        });
    });
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
    document.querySelectorAll('.payment-method').forEach(el => el.classList.remove('selected'));
    const el = document.querySelector(`[data-method="${method}"]`);
    if (el) el.classList.add('selected');
}

function togglePartialPayment() {
    const checkbox = document.getElementById('partial-payment-checkbox');
    if (!checkbox) return;
    isPartialPayment = checkbox.checked;

    const partial = document.getElementById('partial-payment-section');
    const normal = document.getElementById('normal-payment-section');
    if (partial && normal) {
        if (isPartialPayment) {
            partial.classList.remove('hidden');
            normal.classList.add('hidden');
            updateProductSelectionList();
        } else {
            partial.classList.add('hidden');
            normal.classList.remove('hidden');
        }
    }
    updatePaymentCalculations();
}

function updateProductSelectionList() {
    const container = document.getElementById('product-selection-list');
    if (!container) return;
    container.innerHTML = '';

    if (currentSaleItems.length === 0) {
        container.innerHTML = '<p class="empty-state">No hay productos en la venta</p>';
        selectedProducts = [];
        return;
    }

    currentSaleItems.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = 'product-checkbox';
        row.innerHTML = `
            <input type="checkbox" id="product-${index}" onchange="updateSelectedProducts(${index})" checked>
            <label for="product-${index}" class="grow">
                <strong>${esc(item.name)}</strong> - ${item.quantity} x S/${money(item.price)} = S/${money(item.price * item.quantity)}
            </label>`;
        container.appendChild(row);
    });

    selectedProducts = currentSaleItems.map((_, i) => i);
    updateSelectedTotal();
}

function updateSelectedProducts(index) {
    const cb = document.getElementById(`product-${index}`);
    if (!cb) return;
    if (cb.checked) {
        if (!selectedProducts.includes(index)) selectedProducts.push(index);
    } else {
        selectedProducts = selectedProducts.filter(i => i !== index);
    }
    updateSelectedTotal();
}

function updateSelectedTotal() {
    const totalSubtotal = currentSaleItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const selectedSubtotal = selectedProducts.reduce((s, idx) => {
        const it = currentSaleItems[idx];
        return s + (it ? it.price * it.quantity : 0);
    }, 0);

    // Descuento proporcional a lo seleccionado (válido para % y monto fijo)
    const d = computeDiscount(totalSubtotal);
    const selectedDiscount = totalSubtotal > 0 ? d.value * (selectedSubtotal / totalSubtotal) : 0;
    const selectedTotal = selectedSubtotal - selectedDiscount;

    setText('selected-total', money(selectedTotal));
    const pay = document.getElementById('payment-amount');
    if (pay) pay.value = money(selectedTotal);

    let info = document.getElementById('discount-info');
    if (!info) {
        const container = document.getElementById('partial-payment-section');
        if (container) {
            container.insertAdjacentHTML('beforeend', `
                <div class="discount-info alert alert-info" id="discount-info">
                    <i class="fas fa-tag"></i> Descuento aplicado: S/ <span id="selected-discount-amount">0.00</span>
                </div>`);
            info = document.getElementById('discount-info');
        }
    }
    if (info) {
        if (currentDiscount && selectedDiscount > 0) {
            setText('selected-discount-amount', money(selectedDiscount));
            info.style.display = 'block';
        } else {
            info.style.display = 'none';
        }
    }
    calculateRemaining();
}

function calculateRemaining() {
    const selectedTotal = parseFloat(document.getElementById('selected-total')?.textContent) || 0;
    const paymentAmount = parseFloat(document.getElementById('payment-amount')?.value) || 0;
    setText('entered-amount', money(paymentAmount));
    setText('change-amount', money(Math.max(0, paymentAmount - selectedTotal)));
    setText('pending-amount', money(Math.max(0, selectedTotal - paymentAmount)));
}

function calculateChange() {
    const total = parseFloat(document.getElementById('sale-total')?.textContent) || 0;
    const rawReceived = document.getElementById('amount-received')?.value;
    const received = parseFloat(rawReceived) || 0;
    setText('normal-change', rawReceived === '' ? '0.00' : money(Math.max(0, received - total)));
}

function updatePaymentCalculations() {
    if (isPartialPayment) calculateRemaining();
    else calculateChange();
}

// === DESCUENTOS ===
function loadDiscountReasons() {
    const reasons = [
        'Cliente frecuente', 'Promoción especial', 'Compra al por mayor', 'Daño en empaque',
        'Producto de exhibición', 'Pago en efectivo', 'Primera compra', 'Temporada baja', 'Otro (especificar)'
    ];
    const select = document.getElementById('discount-reason');
    if (!select) return;
    select.innerHTML = '<option value="">Seleccione motivo</option>';
    reasons.forEach(reason => {
        const option = document.createElement('option');
        option.value = reason;
        option.textContent = reason;
        select.appendChild(option);
    });
}

function handleDiscountReasonChange() {
    const reason = document.getElementById('discount-reason').value;
    const container = scoped('#sales-section', 'custom-reason-container');
    if (!container) return;
    container.classList.toggle('hidden', reason !== 'Otro (especificar)');
}

function toggleDiscountSection() {
    const checked = document.getElementById('apply-discount-checkbox').checked;
    const controls = document.getElementById('discount-controls');
    if (checked) {
        controls.classList.remove('hidden');
    } else if (!currentDiscount) {
        controls.classList.add('hidden');
    } else if (confirm('¿Desea quitar el descuento aplicado?')) {
        clearDiscount();
        controls.classList.add('hidden');
    } else {
        document.getElementById('apply-discount-checkbox').checked = true;
    }
}

function updateDiscountCalculation() {
    const type = document.getElementById('discount-type').value;
    const amount = parseFloat(document.getElementById('discount-amount').value) || 0;
    const subtotal = currentSaleItems.reduce((s, i) => s + i.price * i.quantity, 0);

    let value;
    if (type === 'percentage') {
        value = subtotal * (amount / 100);
        setText('discount-amount-label', 'Descuento (%)');
    } else {
        value = Math.min(amount, subtotal);
        setText('discount-amount-label', 'Descuento (S/)');
    }

    const preview = document.getElementById('discount-preview');
    if (subtotal > 0 && amount > 0) {
        preview.classList.remove('hidden');
        setText('preview-subtotal', money(subtotal));
        setText('preview-discount', money(value));
        setText('preview-total', money(subtotal - value));
    } else {
        preview.classList.add('hidden');
    }
}

function setDiscountActions(mode) {
    const actions = document.querySelector('.discount-actions');
    if (!actions) return;
    actions.innerHTML = mode === 'applied'
        ? `<button type="button" class="btn btn-warning btn-sm" onclick="modifyDiscount()"><i class="fas fa-edit"></i> Modificar Descuento</button>
           <button type="button" class="btn btn-danger btn-sm" onclick="removeDiscount()"><i class="fas fa-trash"></i> Quitar Descuento</button>`
        : `<button type="button" class="btn btn-success btn-sm" onclick="applyDiscount()"><i class="fas fa-check"></i> Aplicar Descuento</button>
           <button type="button" class="btn btn-danger btn-sm" onclick="cancelDiscount()"><i class="fas fa-times"></i> Cancelar</button>`;
}

function setDiscountInputsDisabled(disabled) {
    ['discount-type', 'discount-amount', 'discount-reason', 'custom-discount-reason'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = disabled;
    });
}

function applyDiscount() {
    const type = document.getElementById('discount-type').value;
    const amount = parseFloat(document.getElementById('discount-amount').value) || 0;
    let reason = document.getElementById('discount-reason').value;
    if (reason === 'Otro (especificar)') {
        reason = document.getElementById('custom-discount-reason').value.trim();
    }

    if (!reason) return showAlert('❌ Seleccione o especifique un motivo para el descuento', 'error');
    if (amount <= 0) return showAlert('❌ Ingrese un monto de descuento válido mayor a 0', 'error');

    const subtotal = currentSaleItems.reduce((s, i) => s + i.price * i.quantity, 0);
    if (subtotal === 0) return showAlert('❌ No hay productos en la venta para aplicar descuento', 'error');
    if (type === 'percentage' && amount > 100) return showAlert('❌ El porcentaje no puede ser mayor a 100%', 'error');
    if (type !== 'percentage' && amount > subtotal) return showAlert('❌ El descuento no puede ser mayor al subtotal', 'error');

    const value = type === 'percentage' ? subtotal * (amount / 100) : amount;
    currentDiscount = { type, amount, reason, value };
    updateSaleTotals();
    if (isPartialPayment) updateSelectedTotal();

    showAlert(type === 'percentage'
        ? `✅ Descuento del ${amount}% aplicado (-S/${money(value)})`
        : `✅ Descuento de S/${money(amount)} aplicado`, 'success');

    setDiscountInputsDisabled(true);
    setDiscountActions('applied');
}

function clearDiscount() {
    currentDiscount = null;
    updateSaleTotals();

    document.getElementById('discount-amount').value = '0';
    document.getElementById('discount-reason').value = '';
    const custom = document.getElementById('custom-discount-reason');
    if (custom) custom.value = '';
    const container = scoped('#sales-section', 'custom-reason-container');
    if (container) container.classList.add('hidden');
    document.getElementById('discount-preview').classList.add('hidden');

    setDiscountInputsDisabled(false);
    setDiscountActions('edit');
}

function cancelDiscount() {
    clearDiscount();
    document.getElementById('apply-discount-checkbox').checked = false;
    document.getElementById('discount-controls').classList.add('hidden');
}

function modifyDiscount() {
    setDiscountInputsDisabled(false);
    setDiscountActions('edit');
    showAlert('✏️ Ahora puede modificar el descuento', 'info');
}

function removeDiscount() {
    if (!confirm('¿Está seguro de quitar el descuento aplicado?')) return;
    clearDiscount();
    document.getElementById('apply-discount-checkbox').checked = false;
    document.getElementById('discount-controls').classList.add('hidden');
    showAlert('✅ Descuento removido correctamente', 'success');
}

// === FINALIZAR VENTA ===
// Orden: validar TODO -> descontar stock -> guardar venta (con rollback si falla)
async function completeSale() {
    const clientId = parseInt(document.getElementById('sale-client').value);
    const requiresShipping = !!document.getElementById('requires-shipping')?.checked;

    if (!clientId) return showAlert('❌ Seleccione un cliente', 'error');
    if (currentSaleItems.length === 0) return showAlert('❌ No hay productos en el carrito', 'error');

    if (requiresShipping) {
        if (!document.getElementById('shipping-city').value) return showAlert('❌ Seleccione la ciudad de envío', 'error');
        if (!document.getElementById('shipping-address').value.trim()) return showAlert('❌ Ingrese la dirección de envío', 'error');
    }

    try {
        const [clients, products, sales] = await Promise.all([getClients(), getProducts(), getSales()]);

        const client = clients.find(c => c.id === clientId);
        if (!client) return showAlert('❌ Cliente no encontrado', 'error');

        // Stock actual (Firebase), no el de la pantalla
        for (const item of currentSaleItems) {
            const product = products.find(p => p.id === item.productId);
            if (!product) return showAlert(`❌ Producto ${item.name} no encontrado`, 'error');
            if (product.stock < item.quantity) {
                return showAlert(`❌ Stock insuficiente para ${product.name}. Disponible: ${product.stock}, Solicitado: ${item.quantity}`, 'error');
            }
        }

        const subtotal = round2(currentSaleItems.reduce((s, i) => s + i.price * i.quantity, 0));
        const d = computeDiscount(subtotal);
        const total = round2(subtotal - d.value);

        const saleData = {
            id: sales.length > 0 ? Math.max(...sales.map(s => s.id)) + 1 : 1,
            clientId,
            clientName: client.name,
            items: currentSaleItems.map(item => ({
                productId: item.productId,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                total: round2(item.price * item.quantity)
            })),
            subtotal,
            discount: currentDiscount ? {
                type: currentDiscount.type,
                amount: currentDiscount.amount,
                value: d.value,
                reason: currentDiscount.reason,
                percentage: d.percentage
            } : null,
            total,
            date: todayStr(),
            time: nowTimeStr(),
            paymentMethod: selectedPaymentMethod,
            stockDeducted: true,
            requiresShipping,
            shippingStatus: requiresShipping ? 'pending' : 'not_required',
            shippingCode: requiresShipping ? generateProductBasedCode() : null,
            shippingCity: requiresShipping ? document.getElementById('shipping-city').value : null,
            shippingAddress: requiresShipping ? document.getElementById('shipping-address').value.trim() : null,
            shippingReference: requiresShipping ? document.getElementById('shipping-reference').value.trim() : null,
            shippingPhone: requiresShipping ? document.getElementById('shipping-phone').value.trim() : null
        };

        if (isPartialPayment && selectedProducts.length > 0) {
            const selectedSubtotal = selectedProducts.reduce((s, idx) => {
                const it = currentSaleItems[idx];
                return s + (it ? it.price * it.quantity : 0);
            }, 0);
            const selectedDiscount = subtotal > 0 ? d.value * (selectedSubtotal / subtotal) : 0;
            const selectedTotal = round2(selectedSubtotal - selectedDiscount);

            const entered = parseFloat(document.getElementById('payment-amount').value) || 0;
            if (entered <= 0) return showAlert('❌ Ingrese un monto de pago válido', 'error');

            const paidAmount = round2(Math.min(entered, total));
            const pendingAmount = round2(total - paidAmount);

            saleData.isPartialPayment = pendingAmount > 0;
            saleData.status = pendingAmount > 0 ? 'Separado' : 'Pagado';
            saleData.paidAmount = paidAmount;
            saleData.pendingAmount = pendingAmount;
            saleData.selectedProducts = selectedProducts.map(idx => currentSaleItems[idx].productId);
            saleData.selectedTotal = selectedTotal;
            saleData.selectedDiscount = round2(selectedDiscount);
        } else {
            const received = parseFloat(document.getElementById('amount-received').value) || total;
            if (received + 0.005 < total) return showAlert('❌ El monto recibido no cubre el total de la venta', 'error');
            saleData.isPartialPayment = false;
            saleData.status = 'Pagado';
            saleData.paidAmount = total;
            saleData.pendingAmount = 0;
        }

        // 1) Stock  2) Venta (rollback del stock si falla guardar la venta)
        const updatedProducts = applyStockChange(products, currentSaleItems, -1);
        await saveProducts(updatedProducts);
        try {
            sales.push(saleData);
            await saveSales(sales);
        } catch (err) {
            await saveProducts(products);
            throw err;
        }

        // Movimientos de inventario (no bloquean la venta si fallan)
        recordInventoryMovementsBatch(saleData.items.map(it => {
            const prev = products.find(p => p.id === it.productId)?.stock ?? 0;
            return {
                productId: it.productId,
                type: 'sale',
                quantity: -it.quantity,
                previousStock: prev,
                newStock: prev - it.quantity,
                reason: `Venta #${pad(saleData.id)}`,
                notes: '',
                user: 'Administrador',
                date: saleData.date
            };
        })).catch(e => console.warn('No se registró el movimiento de inventario:', e));

        await showSaleReceipt(saleData.id);
        clearCurrentSale();
        showAlert('✅ Venta registrada y stock actualizado correctamente', 'success');
    } catch (error) {
        console.error('❌ Error al finalizar venta:', error);
        showAlert('❌ Error al finalizar venta: ' + error.message, 'error');
    }
}

function clearCurrentSale() {
    currentSaleItems = [];
    selectedProducts = [];
    selectedProductForCart = null;
    currentDiscount = null;

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = v; };
    setVal('sale-client', '');
    setChk('partial-payment-checkbox', false);
    setVal('amount-received', '');
    setVal('payment-amount', '');
    setChk('apply-discount-checkbox', false);
    setVal('discount-amount', '0');
    setVal('discount-reason', '');
    setDiscountInputsDisabled(false);
    setDiscountActions('edit');

    togglePartialPayment();
    toggleDiscountSection();
    updateCartDisplay();
    updateSaleTotals();
    document.getElementById('quantity-controls')?.classList.add('hidden');
}

function generateProductBasedCode() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

// === DASHBOARD ===
async function updateDashboardStats() {
    try {
        const [products, clients, sales] = await Promise.all([getProducts(), getClients(), getSales()]);

        const now = new Date();
        const monthlyRevenue = sales.reduce((sum, sale) => {
            const d = parseDate(sale.date);
            return (d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear())
                ? sum + (parseFloat(sale.total) || 0) : sum;
        }, 0);

        const lowStock = products.filter(p => {
            const s = parseInt(p.stock) || 0;
            return s > 0 && s <= (parseInt(p.minStock) || 5);
        }).length;
        const outOfStock = products.filter(p => (parseInt(p.stock) || 0) === 0).length;

        const shippingSales = sales.filter(s => s.requiresShipping === true);
        const todaySales = sales.filter(s => sameDay(parseDate(s.date), now)).length;
        const totalRevenue = sales.reduce((s, x) => s + (parseFloat(x.total) || 0), 0);
        const avgTicket = sales.length ? totalRevenue / sales.length : 0;

        setText('total-products', products.length);
        setText('monthly-revenue', `S/ ${money(monthlyRevenue)}`);
        setText('total-clients', clients.length);
        setText('total-shipping', shippingSales.length);
        setText('total-sales', sales.length);
        setText('pending-shipping', shippingSales.filter(s => s.shippingStatus === 'pending').length);
        setText('low-stock-products', lowStock);
        setText('today-sales', todaySales);
        setText('average-ticket', `S/ ${money(avgTicket)}`);
        setText('conversion-rate', `${calculateConversionRate(sales, clients)}%`);
        setText('low-stock-alert', lowStock + outOfStock);

        updateCriticalAlertsWithProducts(products);
        loadRecentSalesSummary();
        updateDashboardCharts(sales, products);
    } catch (error) {
        console.error('❌ Error actualizando dashboard:', error);
    }
}

async function updateCriticalAlerts() {
    try {
        updateCriticalAlertsWithProducts(await getProducts());
    } catch (error) {
        console.error('❌ Error cargando productos para alertas:', error);
    }
}

// Alerta numérica de stock (sin parámetros)
async function updateStockAlerts() {
    const products = await getProducts();
    const n = products.filter(p => (parseInt(p.stock) || 0) <= (parseInt(p.minStock) || 5)).length;
    setText('low-stock-alert', n);
}

function updateCriticalAlertsWithProducts(products) {
    const container = document.getElementById('critical-alerts-container');
    if (!container) return;

    const outOfStock = products.filter(p => (parseInt(p.stock) || 0) === 0);
    const lowStock = products.filter(p => {
        const s = parseInt(p.stock) || 0;
        return s > 0 && s <= (parseInt(p.minStock) || 5);
    });

    let html = '';
    if (outOfStock.length > 0) {
        html += `<div class="alert alert-error mt-2"><i class="fas fa-times-circle"></i>
            <strong>${outOfStock.length} producto(s) sin stock:</strong>
            ${outOfStock.slice(0, 3).map(p => esc(p.name)).join(', ')}
            ${outOfStock.length > 3 ? `... y ${outOfStock.length - 3} más` : ''}</div>`;
    }
    if (lowStock.length > 0) {
        html += `<div class="alert alert-warning mt-2"><i class="fas fa-exclamation-triangle"></i>
            <strong>${lowStock.length} producto(s) con stock bajo:</strong>
            ${lowStock.slice(0, 3).map(p => `${esc(p.name)} (${p.stock} unidades)`).join(', ')}
            ${lowStock.length > 3 ? `... y ${lowStock.length - 3} más` : ''}</div>`;
    }
    container.innerHTML = html;
}

function calculateConversionRate(sales, clients) {
    if (clients.length === 0) return 0;
    const buyers = new Set(sales.map(s => s.clientId)).size;
    return Math.min(Math.round((buyers / clients.length) * 1000) / 10, 100);
}

async function loadRecentSalesSummary() {
    try {
        const sales = await getSales();
        const clients = await getClients();
        const tbody = document.getElementById('recent-sales-summary-body');
        if (!tbody) return;

        const recent = [...sales].sort((a, b) => b.id - a.id).slice(0, 5);
        if (recent.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="empty-state"><i class="fas fa-receipt"></i><p>No hay ventas recientes</p></td></tr>`;
            return;
        }
        tbody.innerHTML = recent.map(sale => {
            const client = clients.find(c => c.id === sale.clientId);
            const name = client ? client.name : 'N/A';
            return `<tr>
                <td>#${pad(sale.id)}</td>
                <td>${esc(name.length > 20 ? name.substring(0, 20) + '...' : name)}</td>
                <td>S/ ${money(sale.total)}</td>
                <td>${esc(sale.date || 'N/A')}</td>
            </tr>`;
        }).join('');
    } catch (error) {
        console.error('Error cargando ventas recientes:', error);
    }
}

// === HISTORIAL DE VENTAS ===
function saleStatusClass(status) {
    return status === 'Pagado' ? 'badge-success' : (status === 'Separado' || status === 'Parcial') ? 'badge-warning' : 'badge-danger';
}

async function loadSalesHistory() {
    const sales = await getSales();
    const clients = await getClients();
    const tbody = document.getElementById('sales-history-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (sales.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fas fa-receipt"></i><p>No hay ventas registradas</p></td></tr>';
        return;
    }

    [...sales].sort((a, b) => b.id - a.id).forEach(sale => {
        const client = clients.find(c => c.id === sale.clientId);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>#${pad(sale.id)}</td>
            <td>${esc(client ? client.name : 'N/A')}</td>
            <td>${esc(sale.date)}</td>
            <td>S/${money(sale.total)}</td>
            <td><span class="badge ${saleStatusClass(sale.status)}">${esc(sale.status)}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="showSaleReceipt(${sale.id})"><i class="fas fa-receipt"></i> Ver</button>
                    <button class="btn btn-success btn-sm" onclick="downloadReceipt(${sale.id})" title="Descargar Boleta"><i class="fas fa-download"></i> Descargar</button>
                    ${sale.status === 'Separado' ? `<button class="btn btn-warning btn-sm" onclick="showPendingSaleDetails(${sale.id})"><i class="fas fa-money-bill-wave"></i> Pagar</button>` : ''}
                    <button class="btn btn-danger btn-sm" onclick="deleteSale(${sale.id})"><i class="fas fa-trash"></i></button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

async function loadRecentSales() {
    try {
        const [sales, clients, products] = await Promise.all([getSales(), getClients(), getProducts()]);
        const tbody = document.getElementById('recent-sales-body');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (sales.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-receipt"></i><p>No hay ventas recientes</p></td></tr>';
            return;
        }

        [...sales].sort((a, b) => b.id - a.id).slice(0, 10).forEach(sale => {
            const client = clients.find(c => c.id === sale.clientId);
            const first = sale.items && sale.items.length > 0 ? sale.items[0] : null;
            let productHTML;
            let qty = 0;

            if (first) {
                qty = first.quantity;
                const product = products.find(p => p.id === first.productId);
                productHTML = `
                    <div class="product-cell">
                        <div class="product-image-container">
                            ${product && product.image
                                ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" class="product-img-medium" onerror="this.style.display='none'">`
                                : `<div class="product-img-placeholder-medium"><i class="fas fa-box"></i></div>`}
                        </div>
                        <div class="product-details-compact">
                            <div class="product-name-truncate">${esc(first.name)}</div>
                            <div class="product-info-small">
                                ${first.price > 0 ? `<span>S/ ${money(first.price)} c/u</span>` : ''}
                                ${sale.items.length > 1 ? `<span class="more-products">+${sale.items.length - 1} más</span>` : ''}
                            </div>
                        </div>
                    </div>`;
            } else {
                productHTML = `
                    <div class="product-cell">
                        <div class="product-image-container"><div class="product-img-placeholder-medium"><i class="fas fa-question-circle"></i></div></div>
                        <div class="product-details-compact"><div class="product-name-truncate">Producto no disponible</div></div>
                    </div>`;
            }

            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="sale-id"><strong>#${pad(sale.id)}</strong></td>
                <td class="product-column">${productHTML}</td>
                <td class="client-column">
                    <div class="client-info-compact">
                        <strong>${esc(client ? client.name : 'N/A')}</strong>
                        ${client && client.phone ? `<br><small class="text-muted">${esc(client.phone)}</small>` : ''}
                    </div>
                </td>
                <td class="quantity-column"><span class="quantity-badge">${qty}</span></td>
                <td class="date-column">${esc(sale.date)}${sale.time ? `<br><small class="text-muted">${esc(sale.time)}</small>` : ''}</td>
                <td class="total-column"><strong>S/ ${money(sale.total)}</strong></td>
                <td class="status-column"><span class="badge ${saleStatusClass(sale.status)}">${esc(sale.status)}</span></td>`;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('❌ Error en loadRecentSales:', error);
    }
}

// Eliminar venta = devolver el stock que se descontó al registrarla
async function deleteSale(saleId) {
    if (!confirm('¿Está seguro de eliminar esta venta?\n\nEl stock de sus productos volverá al inventario. Esta acción no se puede deshacer.')) return;

    const sales = await getSales();
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return showAlert('Venta no encontrada', 'error');

    try {
        await restoreStockForSale(sale);
        await saveSales(sales.filter(s => s.id !== saleId));
        showAlert('Venta eliminada y stock devuelto correctamente', 'success');
    } catch (error) {
        showAlert('❌ Error al eliminar la venta: ' + error.message, 'error');
    }
}

function clearAllSalesHistory() {
    getSales().then(sales => {
        if (sales.length === 0) return showAlert('No hay ventas en el historial', 'info');

        if (confirm(`¿Está COMPLETAMENTE SEGURO de eliminar TODAS las ${sales.length} ventas del historial?\n\n⚠️ Esto reinicia el contador a #0001 y NO devuelve el stock.\n\n¡ESTA ACCIÓN NO SE PUEDE DESHACER!`)) {
            if (confirm('🔴 ÚLTIMA CONFIRMACIÓN:\n\n¿Realmente desea borrar TODO el historial de ventas?')) {
                saveSales([]).then(() => showAlert('✅ Historial de ventas eliminado completamente.', 'success'));
            }
        }
    });
}

// === VENTAS PENDIENTES ===
const isPending = (s) => s.status === 'Separado' || s.status === 'Parcial' || (s.pendingAmount && s.pendingAmount > 0);

function getPendingStatusClass(status) {
    switch (status) {
        case 'Separado': return 'status-separado';
        case 'Parcial': return 'status-parcial';
        case 'Entregado': return 'status-entregado';
        default: return 'status-pendiente';
    }
}

function isSaleOverdue(sale) {
    const d = parseDate(sale.deliveryDate);
    return !!d && d < startOfDay(new Date());
}

async function loadPendingSalesSection() {
    await loadPendingSalesTable();
    await loadPendingSalesStats();
    await loadPendingReminders();
}

async function loadPendingSalesTable() {
    const [sales, clients, products] = await Promise.all([getSales(), getClients(), getProducts()]);
    const tbody = document.getElementById('pending-sales-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const pendingSales = sales.filter(isPending);
    if (pendingSales.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="empty-state"><i class="fas fa-clock"></i><p>No hay ventas pendientes</p></td></tr>`;
        return;
    }

    pendingSales.sort(dateDesc);

    pendingSales.forEach(sale => {
        const client = clients.find(c => c.id === sale.clientId);
        const overdue = isSaleOverdue(sale);
        const pendingAmount = sale.pendingAmount != null ? sale.pendingAmount : sale.total;

        const productsHTML = sale.items.slice(0, 2).map(item => {
            const product = products.find(p => p.id === item.productId);
            const img = product?.image
                ? `<img src="${esc(product.image)}" alt="${esc(item.name)}" class="product-mini-image" onerror="this.style.display='none'">`
                : `<div class="product-mini-icon"><i class="fas fa-box"></i></div>`;
            return `<div class="product-mini-item">
                <div class="product-mini-image-container">${img}</div>
                <div class="product-mini-info">
                    <span class="product-mini-name">${esc(item.name)}</span>
                    <span class="product-mini-quantity">(${item.quantity} und.)</span>
                </div></div>`;
        }).join('');

        const row = document.createElement('tr');
        row.className = overdue ? 'overdue-sale' : '';
        row.innerHTML = `
            <td><strong>#${pad(sale.id)}</strong>${overdue ? '<br><small class="overdue-badge">VENCIDA</small>' : ''}</td>
            <td><div class="client-info-small"><strong>${esc(client ? client.name : 'N/A')}</strong><br><small>${esc(client ? client.phone || 'Sin teléfono' : '')}</small></div></td>
            <td>${esc(sale.date)}</td>
            <td><div class="products-preview-with-images">${productsHTML}${sale.items.length > 2 ? `<span class="more-products">+${sale.items.length - 2} más</span>` : ''}</div></td>
            <td><strong>S/ ${money(sale.total)}</strong></td>
            <td>S/ ${money(sale.paidAmount)}</td>
            <td><strong class="pending-amount">S/ ${money(pendingAmount)}</strong></td>
            <td><span class="status-badge ${getPendingStatusClass(sale.status)}">${esc(sale.status)}</span></td>
            <td>${sale.deliveryDate ? `<span class="${overdue ? 'overdue-date' : ''}">${esc(sale.deliveryDate)}</span>` : '<span class="no-date">No definida</span>'}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="managePendingSale(${sale.id})"><i class="fas fa-edit"></i> Gestionar</button>
                    <button class="btn btn-success btn-sm" onclick="completePendingSale(${sale.id})"><i class="fas fa-check"></i> Completar</button>
                    <button class="btn btn-info btn-sm" onclick="showSaleReceipt(${sale.id})"><i class="fas fa-receipt"></i> Ver</button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

async function loadPendingSalesStats() {
    const sales = await getSales();
    const pendingSales = sales.filter(isPending);
    const totalPending = pendingSales.reduce((s, x) => s + (x.pendingAmount != null ? x.pendingAmount : x.total), 0);
    const delivered = sales.filter(s => s.status === 'Entregado' || s.deliveryStatus === 'entregado').length;
    const overdue = pendingSales.filter(isSaleOverdue).length;

    // #total-delivered existe también en Envíos: se busca dentro de su sección
    const scopeSel = '#pending-sales-section';
    const set = (id, v) => { const el = scoped(scopeSel, id); if (el) el.textContent = v; };
    set('total-pending-sales', pendingSales.length);
    set('total-pending-amount', `S/ ${money(totalPending)}`);
    set('total-delivered', delivered);
    set('overdue-sales', overdue);

    const badge = document.getElementById('pending-sales-badge');
    if (badge) {
        badge.textContent = pendingSales.length;
        badge.style.display = pendingSales.length > 0 ? 'flex' : 'none';
    }
}

async function loadPendingReminders() {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const container = document.getElementById('pending-reminders');
    if (!container) return;

    const list = sales.filter(s => (s.status === 'Separado' || s.status === 'Parcial') && s.deliveryDate);
    if (list.length === 0) {
        container.innerHTML = `<div class="alert alert-info"><i class="fas fa-info-circle"></i> No hay recordatorios de entregas pendientes.</div>`;
        return;
    }

    list.sort((a, b) => (parseDate(a.deliveryDate) || 0) - (parseDate(b.deliveryDate) || 0));
    container.innerHTML = '';
    const today = startOfDay(new Date());

    list.forEach(sale => {
        const dd = parseDate(sale.deliveryDate);
        if (!dd) return;
        const diff = Math.round((dd - today) / 86400000);

        let alertType, icon, message;
        if (diff < 0) { alertType = 'error'; icon = 'fa-exclamation-triangle'; message = `ENTREGA VENCIDA hace ${Math.abs(diff)} días`; }
        else if (diff === 0) { alertType = 'warning'; icon = 'fa-bell'; message = 'ENTREGA PARA HOY'; }
        else if (diff <= 3) { alertType = 'warning'; icon = 'fa-clock'; message = `Entrega en ${diff} día${diff > 1 ? 's' : ''}`; }
        else return;

        const client = clients.find(c => c.id === sale.clientId);
        const pendingAmount = sale.pendingAmount != null ? sale.pendingAmount : sale.total;
        const el = document.createElement('div');
        el.className = `alert alert-${alertType} reminder-item`;
        el.innerHTML = `
            <div class="reminder-content">
                <div class="reminder-header"><i class="fas ${icon}"></i> <strong>${message}</strong></div>
                <div class="reminder-details">
                    <span><strong>Venta #${pad(sale.id)}</strong> - ${esc(client ? client.name : 'N/A')}</span>
                    <span>Entrega: ${esc(sale.deliveryDate)}</span>
                    <span>Pendiente: S/ ${money(pendingAmount)}</span>
                </div>
                <div class="reminder-actions">
                    <button class="btn btn-primary btn-sm" onclick="managePendingSale(${sale.id})"><i class="fas fa-edit"></i> Gestionar</button>
                    <button class="btn btn-success btn-sm" onclick="completePendingSale(${sale.id})"><i class="fas fa-check"></i> Completar</button>
                </div>
            </div>`;
        container.appendChild(el);
    });
}

async function managePendingSale(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    currentPendingSale = sales.find(s => s.id === saleId);
    if (!currentPendingSale) return showAlert('Venta no encontrada', 'error');

    const sale = currentPendingSale;
    const client = clients.find(c => c.id === sale.clientId);
    const pendingAmount = sale.pendingAmount != null ? sale.pendingAmount : sale.total;

    document.getElementById('pending-sale-details').innerHTML = `
        <div class="sale-header-info">
            <div class="sale-basic-info">
                <h4>Venta #${pad(sale.id)}</h4>
                <p><strong>Cliente:</strong> ${esc(client ? client.name : 'N/A')}</p>
                <p><strong>Teléfono:</strong> ${esc(client ? client.phone || 'No registrado' : 'N/A')}</p>
                <p><strong>Fecha de separación:</strong> ${esc(sale.date)}</p>
            </div>
            <div class="sale-financial-info">
                <div class="financial-item"><label>Total:</label><span>S/ ${money(sale.total)}</span></div>
                <div class="financial-item"><label>Pagado:</label><span>S/ ${money(sale.paidAmount)}</span></div>
                <div class="financial-item pending"><label>Pendiente:</label><span>S/ ${money(pendingAmount)}</span></div>
            </div>
        </div>
        <div class="sale-products-list">
            <h5>Productos Separados</h5>
            <div class="products-table">
                ${sale.items.map(item => `
                    <div class="product-row">
                        <div class="product-info"><strong>${esc(item.name)}</strong><span>Cantidad: ${item.quantity}</span></div>
                        <div class="product-pricing"><span>S/ ${money(item.price)} c/u</span><span class="product-total">S/ ${money(item.total)}</span></div>
                    </div>`).join('')}
            </div>
        </div>`;

    await loadSaleHistory(saleId);
    document.getElementById('pending-sale-modal').style.display = 'flex';
}

async function loadSaleHistory(saleId) {
    const timeline = document.getElementById('sale-history-timeline');
    if (!timeline) return;
    const sales = await getSales();
    const sale = sales.find(s => s.id === saleId);

    const events = [{ date: sale?.date || '', time: sale?.time || '', action: 'Venta registrada', details: `Estado inicial: ${sale?.status || ''}` }];
    (sale?.paymentHistory || []).forEach(p => events.push({
        date: p.date, time: '', action: `Pago de S/ ${money(p.amount)}`,
        details: `${p.method || ''}${p.notes ? ' - ' + p.notes : ''}`
    }));

    timeline.innerHTML = events.map(ev => `
        <div class="timeline-event">
            <div class="event-dot"></div>
            <div class="event-content">
                <div class="event-header"><strong>${esc(ev.action)}</strong><span class="event-time">${esc(ev.date)} ${esc(ev.time)}</span></div>
                <div class="event-details"><span>Por: Administrador</span>${ev.details ? `<span> - ${esc(ev.details)}</span>` : ''}</div>
            </div>
        </div>`).join('');
}

// El stock YA se descontó al registrar la venta: aquí solo se cobra y se cierra
async function completePendingSale(saleId) {
    if (!confirm('¿Está seguro de marcar esta venta como COMPLETADA?\n\nSe registrará como pagada y entregada.')) return;

    const sales = await getSales();
    const idx = sales.findIndex(s => s.id === saleId);
    if (idx === -1) return;

    sales[idx] = {
        ...sales[idx],
        status: 'Pagado',
        paidAmount: sales[idx].total,
        pendingAmount: 0,
        deliveryDate: todayStr(),
        deliveryStatus: 'entregado'
    };
    await saveSales(sales);

    showAlert('✅ Venta completada exitosamente.', 'success');
    loadPendingSalesSection();
    document.getElementById('pending-sale-modal').style.display = 'none';
}

async function savePendingSaleManagement() {
    if (!currentPendingSale) return;

    const additionalPayment = parseFloat(document.getElementById('additional-payment').value) || 0;
    const paymentMethod = document.getElementById('additional-payment-method').value;
    const paymentNotes = document.getElementById('payment-notes').value;
    const deliveryStatus = document.getElementById('delivery-status').value;
    const deliveryDate = document.getElementById('delivery-date').value;
    const deliveryNotes = document.getElementById('delivery-notes').value;

    const sales = await getSales();
    const idx = sales.findIndex(s => s.id === currentPendingSale.id);
    if (idx === -1) return;

    const sale = { ...sales[idx] };

    if (additionalPayment > 0) {
        const newPaid = round2(Math.min(sale.total, (sale.paidAmount || 0) + additionalPayment));
        const newPending = round2(Math.max(0, sale.total - newPaid));
        sale.paidAmount = newPaid;
        sale.pendingAmount = newPending;
        sale.status = newPending > 0 ? 'Parcial' : 'Pagado';
        sale.paymentHistory = [...(sale.paymentHistory || []), {
            date: todayStr(), amount: additionalPayment, method: paymentMethod, notes: paymentNotes
        }];
    }

    sale.deliveryStatus = deliveryStatus;
    if (deliveryDate) sale.deliveryDate = deliveryDate;
    if (deliveryNotes) sale.deliveryNotes = deliveryNotes;

    sales[idx] = sale;
    await saveSales(sales);

    showAlert('✅ Gestión de venta guardada correctamente', 'success');
    loadPendingSalesSection();
    document.getElementById('pending-sale-modal').style.display = 'none';
}

function toggleDeliveryFields() {
    const status = document.getElementById('delivery-status').value;
    const notes = document.getElementById('delivery-notes-container');
    if (status === 'entregado') {
        notes.style.display = 'block';
        document.getElementById('delivery-date').value = new Date().toISOString().split('T')[0];
    } else {
        notes.style.display = 'none';
    }
}

async function markAsDelivered() {
    if (!currentPendingSale) return;
    if (!confirm('¿Marcar esta venta como ENTREGADA?')) return;
    document.getElementById('delivery-status').value = 'entregado';
    toggleDeliveryFields();
    await savePendingSaleManagement();
}

// Cancelar = eliminar la venta y devolver el stock
async function cancelPendingSale() {
    if (!currentPendingSale) return;
    if (!confirm('¿Está seguro de CANCELAR esta venta pendiente?\n\nEsta acción no se puede deshacer y los productos volverán al stock.')) return;

    const sales = await getSales();
    const sale = sales.find(s => s.id === currentPendingSale.id);
    if (!sale) return;

    try {
        await restoreStockForSale(sale);
        await saveSales(sales.filter(s => s.id !== sale.id));
        showAlert('✅ Venta pendiente cancelada y stock devuelto', 'success');
        loadPendingSalesSection();
        document.getElementById('pending-sale-modal').style.display = 'none';
    } catch (error) {
        showAlert('❌ Error al cancelar: ' + error.message, 'error');
    }
}

function printPendingSaleReceipt() {
    if (currentPendingSale) showSaleReceipt(currentPendingSale.id);
}

// Pago del saldo desde el historial / dashboard (el stock ya está descontado)
async function showPendingSaleDetails(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const sale = sales.find(s => s.id === saleId);
    if (!sale || sale.status !== 'Separado') return;
    const client = clients.find(c => c.id === sale.clientId);

    const modalHTML = `
        <div class="modal" id="pending-payment-modal">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-money-bill-wave"></i> Completar Pago Pendiente</h3>
                        <button class="btn-close close-modal">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="sale-details">
                            <h4>Detalles de la Separación</h4>
                            <div class="detail-grid">
                                <div class="detail-item"><label>Cliente:</label><span>${esc(client ? client.name : 'N/A')}</span></div>
                                <div class="detail-item"><label>Fecha de Separación:</label><span>${esc(sale.date)}</span></div>
                                <div class="detail-item"><label>Total:</label><span>S/ ${money(sale.total)}</span></div>
                                <div class="detail-item"><label>Adelanto Pagado:</label><span>S/ ${money(sale.paidAmount)}</span></div>
                                <div class="detail-item"><label>Saldo Pendiente:</label><span class="pending-amount">S/ ${money(sale.pendingAmount)}</span></div>
                                <div class="detail-item"><label>Método de Pago Original:</label><span>${esc((sale.paymentMethod || '').toUpperCase())}</span></div>
                            </div>
                            <h5>Productos Separados</h5>
                            <div class="table-responsive">
                                <table>
                                    <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio Unit.</th><th>Total</th></tr></thead>
                                    <tbody>
                                        ${sale.items.map(item => `<tr>
                                            <td>${esc(item.name)}</td><td>${item.quantity}</td>
                                            <td>S/ ${money(item.price)}</td><td>S/ ${money(item.total)}</td></tr>`).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-success" onclick="completePendingPayment(${saleId})"><i class="fas fa-check-circle"></i> Completar Pago</button>
                        <button class="btn btn-danger" onclick="closePendingPaymentModal()"><i class="fas fa-times"></i> Cancelar</button>
                    </div>
                </div>
            </div>
        </div>`;

    // Se recrea siempre para que no muestre datos de otra venta
    document.getElementById('pending-payment-modal')?.remove();
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    document.getElementById('pending-payment-modal').style.display = 'flex';
    setupModalClose('pending-payment-modal');
}

async function completePendingPayment(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return showAlert('Venta no encontrada', 'error');
    if (sale.status !== 'Separado') return showAlert('Esta venta ya está pagada', 'info');

    const client = clients.find(c => c.id === sale.clientId);
    if (!confirm(`¿Completar el pago pendiente de ${client ? client.name : 'este cliente'}?\n\nSaldo pendiente: S/ ${money(sale.pendingAmount)}\nTotal original: S/ ${money(sale.total)}`)) return;

    await saveSales(sales.map(s => s.id === saleId ? {
        ...s,
        paidAmount: s.total,
        pendingAmount: 0,
        status: 'Pagado',
        paymentDate: todayStr()
    } : s));

    showAlert('✅ Pago completado exitosamente.', 'success');
    loadPendingSalesDashboard();
    closePendingPaymentModal();
}

function closePendingPaymentModal() {
    const modal = document.getElementById('pending-payment-modal');
    if (modal) modal.style.display = 'none';
}

async function loadPendingSalesDashboard() {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const container = document.getElementById('pending-sales-list');
    if (!container) return;

    const pendingSales = sales.filter(s => s.status === 'Separado');
    if (pendingSales.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-check-circle"></i><p>No hay ventas pendientes</p></div>';
        return;
    }

    container.innerHTML = pendingSales.map(sale => {
        const client = clients.find(c => c.id === sale.clientId);
        return `
            <div class="pending-sale-item">
                <div class="grow">
                    <strong>#${pad(sale.id)} - ${esc(client ? client.name : 'Cliente no encontrado')}</strong><br>
                    <small>Total: S/ ${money(sale.total)} | Pendiente: S/ ${money(sale.pendingAmount)}</small><br>
                    <small>Fecha: ${esc(sale.date)}</small>
                </div>
                <div class="row gap-5">
                    <button class="btn btn-primary btn-sm" onclick="showSaleReceipt(${sale.id})"><i class="fas fa-receipt"></i></button>
                    <button class="btn btn-success btn-sm" onclick="showPendingSaleDetails(${sale.id})"><i class="fas fa-money-bill-wave"></i> Pagar</button>
                </div>
            </div>`;
    }).join('');
}

function filterPendingSales() {
    const statusFilter = document.getElementById('pending-status-filter')?.value || 'all';
    const clientFilter = (document.getElementById('pending-client-filter')?.value || '').toLowerCase();
    const dateFilter = document.getElementById('pending-date-filter')?.value || '';
    const productFilter = (document.getElementById('pending-product-filter')?.value || '').toLowerCase();
    const searchFilter = (document.getElementById('pending-search')?.value || '').toLowerCase();

    document.querySelectorAll('#pending-sales-table-body tr').forEach(row => {
        if (row.querySelector('.empty-state')) return;

        const status = row.querySelector('.status-badge')?.textContent.trim() || '';
        const client = row.querySelector('.client-info-small strong')?.textContent.toLowerCase() || '';
        const dateText = row.querySelector('td:nth-child(3)')?.textContent.trim() || '';
        const rowDate = parseDate(dateText);
        const products = row.querySelector('.products-preview-with-images')?.textContent.toLowerCase() || '';
        const rowText = row.textContent.toLowerCase();

        let show = true;
        if (statusFilter !== 'all' && status !== statusFilter) show = false;
        if (clientFilter && !client.includes(clientFilter)) show = false;
        if (dateFilter && !sameDay(rowDate, parseDate(dateFilter))) show = false;
        if (productFilter && !products.includes(productFilter)) show = false;
        if (searchFilter && !rowText.includes(searchFilter)) show = false;
        row.style.display = show ? '' : 'none';
    });
}

function exportPendingSales() {
    showAlert('📊 Función de exportación en desarrollo', 'info');
}

/* ========================================================================
   🤖 ASISTENTE IA v2 — Tavily + Groq
   Las claves ya NO están en el código: se piden la primera vez y se guardan
   solo en este navegador (localStorage). Para borrarlas:
   localStorage.removeItem('vsb-tavily-key'); localStorage.removeItem('vsb-groq-key');
   ======================================================================== */
(function () {
    const GROQ_MODEL = 'openai/gpt-oss-120b';
    const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
    const CATEGORIAS_DEFAULT = ['Skincare', 'Maquillaje', 'Cabello', 'Corporal', 'Perfumes', 'Accesorios'];
    const TIPOS_PIEL = ['Todas', 'Normal', 'Seca', 'Grasa', 'Mixta', 'Sensible'];
    const $ = id => document.getElementById(id);

    /* Las claves se leen de localStorage. Si faltan, el asistente muestra
       dos campos debajo del buscador para pegarlas (ya no usa prompt(), que Brave/Chrome bloquean). */
    const TAVILY_KEY_FIJA = '';
    const GROQ_KEY_FIJA = '';
    const getTavilyKey = () => (localStorage.getItem('vsb-tavily-key') || TAVILY_KEY_FIJA).trim();
    const getGroqKey = () => (localStorage.getItem('vsb-groq-key') || GROQ_KEY_FIJA).trim();

    /* ---------- Caché localStorage ---------- */
    const CACHE_KEY = 'vsb_ia_cache_v3';
    function cacheGet(q) {
        try {
            const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            const hit = c[q.toLowerCase().trim()];
            if (!hit || Date.now() - hit._ts > 7 * 24 * 60 * 60 * 1000) return null;
            return hit;
        } catch { return null; }
    }
    function cacheSet(q, data) {
        try {
            const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            c[q.toLowerCase().trim()] = { ...data, _ts: Date.now() };
            localStorage.setItem(CACHE_KEY, JSON.stringify(c));
        } catch { /* sin espacio: se ignora */ }
    }

    async function getCategoriasReales() {
        try {
            const cats = (await getCategories()).map(c => c.name).filter(Boolean);
            return cats.length ? cats : CATEGORIAS_DEFAULT;
        } catch { return CATEGORIAS_DEFAULT; }
    }

    async function urlToBase64(url) {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error('No se pudo descargar la imagen');
        const blob = await res.blob();
        return await new Promise((ok, fail) => {
            const r = new FileReader();
            r.onload = () => ok(r.result);
            r.onerror = fail;
            r.readAsDataURL(blob);
        });
    }

    async function llamarGroq(payload, intentos = 3) {
        const key = getGroqKey();
        if (!key) throw new Error('Falta la API key de Groq');
        for (let i = 0; i < intentos; i++) {
            let res;
            try {
                res = await fetch(GROQ_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
                    body: JSON.stringify(payload)
                });
            } catch (e) {
                throw new Error('No se pudo conectar con Groq. Revisa tu internet o si el escudo de Brave / un adblock lo bloquea.');
            }
            if (res.status === 401) { localStorage.removeItem('vsb-groq-key'); throw new Error('API key de Groq inválida'); }
            if (res.status === 429) {
                await new Promise(r => setTimeout(r, 2000 * (i + 1)));
                continue;
            }
            const data = await res.json().catch(() => ({}));
            if (data.error) throw new Error('Groq: ' + (data.error.message || 'error'));
            if (!res.ok) throw new Error('Groq respondió con error ' + res.status);
            return data;
        }
        throw new Error('Groq saturado. Intenta en un minuto.');
    }

    function sanitizeInfo(info, query, categoriasValidas) {
        if (info.name && info.brand) {
            const b = info.brand.toLowerCase().trim();
            if (info.name.toLowerCase().trim().startsWith(b + ' ')) info.name = info.name.slice(info.brand.length).trim();
        }
        if (!info.name) info.name = query;

        const toNum = v => {
            if (v === null || v === undefined || v === '') return '';
            const m = String(v).replace(/[^\d.]/g, '');
            return m ? Number(m) : '';
        };
        info.price = toNum(info.price);
        info.oldPrice = toNum(info.oldPrice);
        if (info.oldPrice && info.price && info.oldPrice <= info.price) info.oldPrice = '';
        info.cost = '';
        info.model = String(info.model || '').trim();
        info.concern = String(info.concern || '').trim();
        info.tiktok = /^https?:\/\/([\w-]+\.)?tiktok\.com\//i.test(info.tiktok || '') ? info.tiktok : '';
        info.stock = toNum(info.stock) || 0;
        info.minStock = toNum(info.minStock) || 5;

        const catHit = info.category && categoriasValidas.find(x => x.toLowerCase() === String(info.category).toLowerCase().trim());
        info.category = catHit || 'Skincare';

        const skinHit = info.skin && TIPOS_PIEL.find(x => x.toLowerCase() === String(info.skin).toLowerCase().trim());
        info.skin = skinHit || 'Todas';

        if (info.description && info.description.length > 500) info.description = info.description.slice(0, 497) + '...';

        if (info.volume) {
            const v = String(info.volume).toLowerCase().replace(/\s+/g, '');
            info.volume = /^\d+(ml|g|oz|gr)$/.test(v) ? v : String(info.volume).trim();
        }
        return info;
    }

    async function buscarInfoProducto(query) {
        const cached = cacheGet(query);
        if (cached) return cached;

        const tavilyKey = getTavilyKey();
        if (!tavilyKey) throw new Error('Falta la API key de Tavily');

        const catsReales = await getCategoriasReales();

        let tv;
        try {
        tv = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tavilyKey}` },
            body: JSON.stringify({
                query: `"${query}" site:yesstyle.com OR site:stylevana.com OR site:sokoglam.com OR site:anua.com OR site:beautyofjoseon.com OR site:cosrx.com OR site:tiktok.com OR "${query}" reseña ingredientes`,
                search_depth: 'advanced',
                include_answer: true,
                include_images: true,
                max_results: 6
            })
        });
        } catch (e) {
            throw new Error('No se pudo conectar con Tavily. Revisa tu internet o si el escudo de Brave / un adblock lo bloquea.');
        }
        if (tv.status === 401 || tv.status === 403) { localStorage.removeItem('vsb-tavily-key'); throw new Error('La clave de Tavily no es válida. Pega una nueva.'); }
        if (tv.status === 429) throw new Error('Tavily llegó a su límite de uso. Espera un momento.');
        if (!tv.ok) throw new Error('Tavily respondió con error ' + tv.status);
        const tvData = await tv.json();

        const contexto = [tvData.answer || '', ...(tvData.results || []).map(r => `[${r.title}] (${r.url}) ${r.content}`)].join('\n\n');
        if (!contexto.trim()) throw new Error('Sin información en la web');

        const gqData = await llamarGroq({
            model: GROQ_MODEL,
            messages: [
                { role: 'system', content: 'Eres un experto en K-beauty. Respondes SIEMPRE en español. Devuelves SOLO JSON válido sin texto extra.' },
                { role: 'user', content:
`Analiza esta información real sobre "${query}":
"""
${contexto}
"""
Devuelve SOLO un JSON válido con esta estructura:
{"name":"","brand":"","model":"","category":"","price":"","oldPrice":"","cost":"","stock":"","minStock":"","description":"","volume":"","skin":"","concern":"","ingredients":"","usage":"","tiktok":""}

REGLAS ESTRICTAS:
1. name: nombre completo oficial tal como lo usa la marca.
2. brand: SOLO la marca (ej. "Anua"). Si no la identificas, "".
3. category: elegir UNA de: ${catsReales.join(', ')}. Si no encaja, "Skincare".
4. price: precio de venta en Perú (S/) si aparece. Si no aparece, "".
5. cost: SIEMPRE "" (dato interno, no existe en internet).
6. stock: 0 por defecto.
7. minStock: 5 por defecto.
8. description: 2-3 oraciones persuasivas, sin prometer resultados médicos.
9. volume: ej. "40ml" o "200ml". Si no aparece, "".
10. skin: elegir UNA de: ${TIPOS_PIEL.join(', ')}. Si no es específico, "Todas".
11. ingredients: solo 3-5 ingredientes que aparezcan en el texto. NO inventar.
12. usage: 3-4 pasos concretos de aplicación.
13. model: línea o serie del producto (ej. "Heartleaf 77%"). Si no aparece, "".
14. concern: preocupación principal que trata, 1-3 palabras (ej. "Acné", "Manchas"). Si no aparece, "".
15. oldPrice: precio anterior/tachado en Perú si aparece. Si no, "".
16. tiktok: SOLO una URL de tiktok.com que aparezca en el texto. Si no hay, "".
17. Si la info NO es del producto real, devuelve name con lo que tengas.
NO inventes datos. Es mejor "" que inventar.` }
            ],
            temperature: 0.1,
            response_format: { type: 'json_object' }
        });

        let info;
        try { info = JSON.parse(gqData.choices[0].message.content); }
        catch { throw new Error('La IA devolvió JSON inválido'); }

        info = sanitizeInfo(info, query, catsReales);

        const bad = /logo|icon|favicon|banner|avatar|sprite|\.svg|\.gif|tiktok\.com|pixel|placeholder/i;
        info._imageUrls = (tvData.images || [])
            .map(i => typeof i === 'string' ? i : i?.url)
            .filter(u => u && /^https?:\/\//i.test(u) && !bad.test(u))
            .slice(0, 6);
        info._imageUrl = info._imageUrls[0] || '';

        cacheSet(query, info);
        return info;
    }

    async function rellenarFormularioIA(info, query) {
        if ($('product-name')) $('product-name').value = info.name || query;
        if ($('product-price')) $('product-price').value = info.price || '';
        if ($('product-cost')) $('product-cost').value = '';
        if ($('product-stock')) $('product-stock').value = info.stock || 0;
        if ($('product-min-stock')) $('product-min-stock').value = info.minStock || 5;
        if ($('product-description')) $('product-description').value = info.description || '';

        const selCat = $('product-category');
        if (selCat && info.category) {
            const opt = [...selCat.options].find(o => o.value.toLowerCase() === info.category.toLowerCase());
            if (opt) selCat.value = opt.value;
        }

        const set = (id, v) => { const el = $(id); if (el) el.value = v ?? ''; };
        set('product-brand', info.brand);
        set('product-model', info.model);
        set('product-skin', info.skin || 'Todas');
        set('product-volume', info.volume);
        set('product-concern', info.concern);
        set('product-old-price', info.oldPrice);
        set('product-ingredients', info.ingredients);
        set('product-usage', info.usage);
        set('product-tiktok', info.tiktok);
        window.__iaExtras = null;

        if (!currentProductImage) {
            const lista = (info._imageUrls && info._imageUrls.length) ? info._imageUrls : (info._imageUrl ? [info._imageUrl] : []);
            const preview = $('image-preview');
            const img = $('preview-image');
            const carga = u => new Promise(ok => {
                const t = new Image();
                t.referrerPolicy = 'no-referrer';
                t.onload = () => ok(t.naturalWidth > 120);
                t.onerror = () => ok(false);
                t.src = u;
            });
            for (const u of lista) {
                let final = '';
                try { final = await urlToBase64(u); }          // se guarda dentro del sistema
                catch (e) { if (await carga(u)) final = u; }    // si bloquea CORS, se guarda el enlace
                if (final) {
                    currentProductImage = final;
                    if (preview && img) { img.referrerPolicy = 'no-referrer'; img.src = final; preview.style.display = 'block'; }
                    break;
                }
            }
            if (!currentProductImage) window.__iaSinImagen = true;
        }
    }

    /* ---------- Interfaz: funciona aunque el script cargue antes o después del modal ---------- */

    function colorEstado(el, tipo) {
        el.style.color = tipo === 'error' ? '#b42318' : tipo === 'ok' ? '#157347' : '';
    }

    function obtenerEstado() {
        let st = $('ia-product-status');
        if (!st) {
            const input = $('ia-product-query');
            if (!input) return null;
            st = document.createElement('small');
            st.id = 'ia-product-status';
            st.style.cssText = 'display:block;margin-top:6px';
            (input.closest('div') || input.parentElement).after(st);
        }
        return st;
    }

    /* Campos para pegar las claves cuando faltan */
    function pedirClaves(status) {
        if ($('ia-claves')) return;
        const caja = document.createElement('div');
        caja.id = 'ia-claves';
        caja.style.cssText = 'display:grid;gap:8px;margin-top:10px';
        caja.innerHTML = `
            <input type="password" id="ia-k-tavily" class="form-control" placeholder="Clave de Tavily (tvly-...)" autocomplete="off">
            <input type="password" id="ia-k-groq" class="form-control" placeholder="Clave de Groq (gsk_...)" autocomplete="off">
            <button type="button" id="ia-k-save" class="btn btn-primary" style="justify-self:start">Guardar claves</button>
            <small style="color:#667">Se guardan solo en este navegador.</small>`;
        status.after(caja);
    }

    document.addEventListener('click', async e => {

        const guardarBtn = e.target.closest('#ia-k-save');

        if (guardarBtn) {
            const t = $('ia-k-tavily').value.trim();
            const g = $('ia-k-groq').value.trim();
            if (t) localStorage.setItem('vsb-tavily-key', t);
            if (g) localStorage.setItem('vsb-groq-key', g);
            const st = obtenerEstado();
            if (getTavilyKey() && getGroqKey()) {
                $('ia-claves').remove();
                st.textContent = '✅ Claves guardadas. Ya puedes buscar.';
                colorEstado(st, 'ok');
            } else {
                st.textContent = '❌ Falta la clave de ' + [!getTavilyKey() && 'Tavily', !getGroqKey() && 'Groq'].filter(Boolean).join(' y ') + '.';
                colorEstado(st, 'error');
            }
            return;
        }

        const rw = e.target.closest('#ia-rewrite-btn');
        if (rw) {
            e.preventDefault();
            const status = obtenerEstado();
            const desc = $('product-description');
            if (!desc || !desc.value.trim()) {
                if (status) { status.textContent = '❌ Escribe o genera primero una descripción.'; colorEstado(status, 'error'); }
                return;
            }
            if (!getGroqKey()) {
                if (status) { status.textContent = 'Pega tu clave de Groq para reescribir.'; colorEstado(status, 'info'); pedirClaves(status); }
                return;
            }
            rw.disabled = true;
            if (status) { status.textContent = '✍️ Reescribiendo descripción...'; colorEstado(status, 'info'); }
            try {
                const g = id => ($(id)?.value || '').trim();
                const data = await llamarGroq({
                    model: GROQ_MODEL,
                    messages: [
                        { role: 'system', content: 'Eres redactor de una tienda de skincare en Perú. Escribes en español, tono cercano y vendedor, sin prometer resultados médicos. Devuelves solo el texto de la descripción.' },
                        { role: 'user', content: `Reescribe esta descripción en 2-3 oraciones atractivas.\nProducto: ${g('product-name')} (${g('product-brand')})\nIngredientes: ${g('product-ingredients')}\nDescripción actual: ${desc.value.trim()}` }
                    ],
                    temperature: 0.45
                });
                const txt = (data.choices?.[0]?.message?.content || '').trim();
                if (!txt) throw new Error('La IA no devolvió texto');
                desc.value = txt;
                if (status) { status.textContent = '✅ Descripción reescrita.'; colorEstado(status, 'ok'); }
            } catch (err) {
                console.error('[IA reescribir]', err);
                if (status) { status.textContent = '❌ ' + (err.message || 'Error'); colorEstado(status, 'error'); }
            } finally { rw.disabled = false; }
            return;
        }

        const btn = e.target.closest('#ia-product-search-btn');

        if (!btn) return;

        e.preventDefault();

        const input = $('ia-product-query');
        const status = obtenerEstado();

        if (!input || !status) return;

        const q = input.value.trim();

        if (!q) {
            status.textContent = '❌ Escribe el nombre del producto.';
            colorEstado(status, 'error');
            return;
        }

        if (!getTavilyKey() || !getGroqKey()) {
            status.textContent = 'Pega tus claves de Tavily y Groq para empezar.';
            colorEstado(status, 'info');
            pedirClaves(status);
            return;
        }

        btn.disabled = true;
        status.textContent = '🔍 Buscando en la web e IA...';
        colorEstado(status, 'info');

        try {
            const info = await buscarInfoProducto(q);
            await rellenarFormularioIA(info, q);
            if (window.__iaSinImagen) {
                window.__iaSinImagen = false;
                status.textContent = '✅ Datos cargados. No se encontró una imagen que cargue: súbela desde "Seleccionar archivo".';
            } else status.textContent = '✅ Datos cargados. Revisa y guarda.';
            colorEstado(status, 'ok');
        } catch (err) {
            console.error('[IA productos]', err);
            status.textContent = '❌ ' + (err.message || 'Error');
            colorEstado(status, 'error');
            if (/clave/i.test(err.message || '')) pedirClaves(status);
        } finally {
            btn.disabled = false;
        }
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target && e.target.id === 'ia-product-query') {
            e.preventDefault();
            const b = $('ia-product-search-btn');
            if (b) b.click();
        }
    });

    /* Limpiar el buscador cada vez que se abre el modal */
    function vigilarModal() {
        const modal = $('product-modal');
        const input = $('ia-product-query');
        const status = $('ia-product-status');
        if (!modal || modal._iaVigilado) return;
        modal._iaVigilado = true;
        new MutationObserver(() => {
            if (modal.style.display === 'flex') {
                if (input) input.value = '';
                if (status) status.textContent = '';
            }
        }).observe(modal, { attributes: true, attributeFilter: ['style'] });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilarModal);
    else vigilarModal();
})();

// === INVENTARIO ===
async function loadInventoryData() {
    await loadInventoryTable();
    await loadInventoryStats();
    await loadInventoryMovements();
    await loadCriticalStockAlerts();
}

function getStockStatusClass(stock, minStock) {
    if (stock === 0) return 'out-of-stock';
    if (stock <= (minStock || 5)) return 'low-stock';
    return 'in-stock';
}

function getStockStatusText(stock, minStock) {
    if (stock === 0) return 'Sin Stock';
    if (stock <= (minStock || 5)) return 'Stock Bajo';
    return 'En Stock';
}

async function loadInventoryTable() {
    const products = await getProducts();
    const tbody = document.getElementById('inventory-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-boxes"></i><p>No hay productos en inventario</p></td></tr>';
        return;
    }

    products.forEach(product => {
        const stock = Number(product.stock) || 0;
        const statusClass = getStockStatusClass(stock, product.minStock);
        const statusText = getStockStatusText(stock, product.minStock);
        const imageHTML = product.image
            ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" class="product-table-image-small" onerror="this.style.display='none'">`
            : `<div class="product-table-icon-small"><i class="fas fa-box"></i></div>`;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <div class="product-info-small">
                    <div class="product-image-cell-small">${imageHTML}</div>
                    <div class="product-text-info"><strong>${esc(product.name)}</strong><br><small>ID: ${product.id}</small></div>
                </div>
            </td>
            <td>${esc(product.category)}</td>
            <td><span class="stock-badge ${statusClass}">${stock}</span></td>
            <td>${product.minStock || 5}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>S/ ${money(product.price * stock)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="quickAdjustStock(${product.id})"><i class="fas fa-edit"></i> Ajustar</button>
                    <button class="btn btn-info btn-sm" onclick="viewProductMovements(${product.id})"><i class="fas fa-history"></i> Historial</button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

async function loadInventoryStats() {
    const [products, movements] = await Promise.all([getProducts(), getInventoryMovements()]);
    const totalValue = products.reduce((s, p) => s + p.price * (Number(p.stock) || 0), 0);
    const low = products.filter(p => p.stock > 0 && p.stock <= (p.minStock || 5)).length;
    const out = products.filter(p => p.stock === 0).length;

    const now = new Date();
    const monthly = movements.filter(m => {
        const d = parseDate(m.date);
        return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;

    setText('total-inventory-value', `S/ ${money(totalValue)}`);
    setText('low-stock-count', low);
    setText('out-of-stock-count', out);
    setText('monthly-movements', monthly);
}

async function loadInventoryMovements() {
    const [movements, products] = await Promise.all([getInventoryMovements(), getProducts()]);
    const tbody = document.getElementById('movements-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (movements.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-exchange-alt"></i><p>No hay movimientos registrados</p></td></tr>';
        return;
    }

    [...movements].sort(dateDesc).forEach(m => {
        const product = products.find(p => p.id === m.productId);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${esc(m.date)}</td>
            <td>${esc(product ? product.name : 'Producto no encontrado')}</td>
            <td><span class="movement-badge ${getMovementTypeClass(m.type)}">${getMovementTypeText(m.type)}</span></td>
            <td>${m.quantity}</td>
            <td>${m.previousStock}</td>
            <td>${m.newStock}</td>
            <td>${esc(m.reason)}</td>
            <td>${esc(m.user || 'Sistema')}</td>`;
        tbody.appendChild(row);
    });
}

function getMovementTypeClass(type) {
    switch (type) {
        case 'entry': return 'movement-entry';
        case 'sale': return 'movement-sale';
        case 'adjustment_increment': return 'movement-adjustment-positive';
        case 'adjustment_decrement': return 'movement-adjustment-negative';
        case 'adjustment_set': return 'movement-adjustment-neutral';
        default: return 'movement-other';
    }
}

function getMovementTypeText(type) {
    switch (type) {
        case 'entry': return 'Entrada';
        case 'sale': return 'Venta';
        case 'adjustment_increment': return 'Ajuste +';
        case 'adjustment_decrement': return 'Ajuste -';
        case 'adjustment_set': return 'Ajuste =';
        default: return 'Otro';
    }
}

async function loadCriticalStockAlerts() {
    const products = await getProducts();
    const container = document.getElementById('critical-stock-alerts');
    if (!container) return;

    const critical = products.filter(p => p.stock === 0 || p.stock <= (p.minStock || 5));
    if (critical.length === 0) {
        container.innerHTML = `<div class="alert alert-success"><i class="fas fa-check-circle"></i> <strong>¡Todo en orden!</strong> No hay productos con stock crítico.</div>`;
        return;
    }

    container.innerHTML = '';
    critical.forEach(product => {
        const type = product.stock === 0 ? 'error' : 'warning';
        const icon = product.stock === 0 ? 'fa-times-circle' : 'fa-exclamation-triangle';
        const el = document.createElement('div');
        el.className = `alert alert-${type}`;
        el.innerHTML = `
            <div class="row-between">
                <div class="row gap-10">
                    <i class="fas ${icon}"></i>
                    <div><strong>${esc(product.name)}</strong> - ${esc(product.category)}<br>
                    <small>Stock actual: ${product.stock} | Stock mínimo: ${product.minStock || 5}</small></div>
                </div>
                <button class="btn btn-primary btn-sm" onclick="quickAdjustStock(${product.id})"><i class="fas fa-edit"></i> Ajustar</button>
            </div>`;
        container.appendChild(el);
    });
}

function filterInventory() {
    const term = (document.getElementById('inventory-search')?.value || '').toLowerCase();
    document.querySelectorAll('#inventory-table-body tr').forEach(row => {
        const name = row.querySelector('td:first-child strong')?.textContent.toLowerCase() || '';
        const cat = row.querySelector('td:nth-child(2)')?.textContent.toLowerCase() || '';
        row.style.display = (name.includes(term) || cat.includes(term)) ? '' : 'none';
    });
}

function filterMovements() {
    const filter = document.getElementById('movement-filter').value;
    document.querySelectorAll('#movements-table-body tr').forEach(row => {
        if (filter === 'all') { row.style.display = ''; return; }
        const type = row.querySelector('.movement-badge')?.textContent.toLowerCase() || '';
        let show = false;
        if (filter === 'entry') show = type === 'entrada';
        else if (filter === 'sale') show = type === 'venta';
        else if (filter === 'adjustment') show = type.includes('ajuste');
        row.style.display = show ? '' : 'none';
    });
}

async function showStockAdjustmentModal() {
    const products = await getProducts();
    const select = document.getElementById('adjustment-product');
    if (!select) return;
    select.innerHTML = '<option value="">Seleccione producto</option>';
    products.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${p.name} (Stock: ${p.stock})`;
        select.appendChild(opt);
    });
    document.getElementById('stock-adjustment-modal').style.display = 'flex';
}

function hideStockAdjustmentModal() {
    document.getElementById('stock-adjustment-modal').style.display = 'none';
    document.getElementById('stock-adjustment-form').reset();
    document.getElementById('stock-info-card').style.display = 'none';
}

async function loadProductStockInfo() {
    const productId = document.getElementById('adjustment-product').value;
    const card = document.getElementById('stock-info-card');
    if (!productId) { card.style.display = 'none'; return; }

    const products = await getProducts();
    const product = products.find(p => p.id === parseInt(productId));
    if (!product) return;
    setText('current-stock', product.stock);
    setText('min-stock', product.minStock || 5);
    setText('unit-value', `S/ ${money(product.price)}`);
    card.style.display = 'block';
}

function toggleAdjustmentReason() {
    const reason = document.getElementById('adjustment-reason').value;
    const container = scoped('#stock-adjustment-modal', 'custom-reason-container');
    if (container) container.style.display = reason === 'other' ? 'block' : 'none';
}

async function applyStockAdjustment() {
    const productId = parseInt(document.getElementById('adjustment-product').value);
    const type = document.getElementById('adjustment-type').value;
    const quantity = parseInt(document.getElementById('adjustment-quantity').value);
    const reason = document.getElementById('adjustment-reason').value;
    const customReason = document.getElementById('custom-adjustment-reason').value;
    const notes = document.getElementById('adjustment-notes').value;

    const invalidQty = isNaN(quantity) || quantity < 0 || (type !== 'set' && quantity === 0);
    if (!productId || invalidQty || !reason) return showAlert('Complete todos los campos requeridos', 'error');

    const products = await getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return showAlert('Producto no encontrado', 'error');

    const previousStock = Number(product.stock) || 0;
    let newStock, movementType;
    if (type === 'increment') { newStock = previousStock + quantity; movementType = 'adjustment_increment'; }
    else if (type === 'decrement') {
        if (quantity > previousStock) return showAlert('No puede reducir más stock del disponible', 'error');
        newStock = previousStock - quantity; movementType = 'adjustment_decrement';
    } else { newStock = quantity; movementType = 'adjustment_set'; }

    product.stock = newStock;
    await saveProducts(products);

    await recordInventoryMovement({
        productId,
        type: movementType,
        quantity: type === 'set' ? (newStock - previousStock) : (type === 'decrement' ? -quantity : quantity),
        previousStock,
        newStock,
        reason: customReason || reason,
        notes,
        user: 'Administrador',
        date: todayStr()
    });

    showAlert(`Stock ajustado correctamente: ${previousStock} → ${newStock}`, 'success');
    hideStockAdjustmentModal();
    loadInventoryData();
}

async function recordInventoryMovementsBatch(list) {
    if (!list.length) return;
    const movements = await getInventoryMovements();
    let nextId = movements.length > 0 ? Math.max(...movements.map(m => m.id || 0)) + 1 : 1;
    list.forEach(m => movements.push({ id: nextId++, ...m }));
    await saveInventoryMovements(movements);
}

const recordInventoryMovement = (movement) => recordInventoryMovementsBatch([movement]);

async function quickAdjustStock(productId) {
    const products = await getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const input = prompt(`Ajuste rápido de stock para: ${product.name}\n\nStock actual: ${product.stock}\nIngrese nuevo stock:`, product.stock);
    if (input === null) return;

    const value = parseInt(input);
    if (isNaN(value) || value < 0) return showAlert('Ingrese un valor válido para el stock', 'error');

    const previousStock = Number(product.stock) || 0;
    product.stock = value;
    await saveProducts(products);

    await recordInventoryMovement({
        productId,
        type: 'adjustment_set',
        quantity: value - previousStock,
        previousStock,
        newStock: value,
        reason: 'Ajuste rápido',
        notes: 'Ajuste realizado desde el panel de inventario',
        user: 'Administrador',
        date: todayStr()
    });

    showAlert(`Stock actualizado: ${previousStock} → ${value}`, 'success');
    loadInventoryData();
}

async function showInventoryEntryModal() {
    const products = await getProducts();
    const select = document.getElementById('entry-product');
    if (!select) return;
    select.innerHTML = '<option value="">Seleccione producto</option>';
    products.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        select.appendChild(opt);
    });
    document.getElementById('inventory-entry-modal').style.display = 'flex';
}

function hideInventoryEntryModal() {
    document.getElementById('inventory-entry-modal').style.display = 'none';
    document.getElementById('inventory-entry-form').reset();
}

async function loadProductCostInfo() {
    const productId = document.getElementById('entry-product').value;
    if (!productId) return;
    const products = await getProducts();
    const product = products.find(p => p.id === parseInt(productId));
    if (product && product.cost) {
        document.getElementById('entry-unit-cost').value = product.cost;
        calculateEntryTotalCost();
    }
}

function calculateEntryTotalCost() {
    const q = parseInt(document.getElementById('entry-quantity').value) || 0;
    const c = parseFloat(document.getElementById('entry-unit-cost').value) || 0;
    document.getElementById('entry-total-cost').value = money(q * c);
}

async function saveInventoryEntry() {
    const productId = parseInt(document.getElementById('entry-product').value);
    const quantity = parseInt(document.getElementById('entry-quantity').value);
    const unitCost = parseFloat(document.getElementById('entry-unit-cost').value);
    const supplier = document.getElementById('entry-supplier').value;
    const invoice = document.getElementById('entry-invoice').value;
    const dateInput = document.getElementById('entry-date').value; // yyyy-mm-dd
    const notes = document.getElementById('entry-notes').value;

    if (!productId || !(quantity > 0) || !(unitCost > 0)) return showAlert('Complete todos los campos requeridos', 'error');

    const products = await getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return showAlert('Producto no encontrado', 'error');

    const previousStock = Number(product.stock) || 0;
    product.stock = previousStock + quantity;
    product.cost = unitCost;
    await saveProducts(products);

    const parsed = parseDate(dateInput);
    await recordInventoryMovement({
        productId,
        type: 'entry',
        quantity,
        previousStock,
        newStock: product.stock,
        reason: 'Compra/Entrada',
        notes: `Proveedor: ${supplier}${invoice ? ` | Factura: ${invoice}` : ''}${notes ? ` | ${notes}` : ''}`,
        user: 'Administrador',
        date: parsed ? parsed.toLocaleDateString('es-PE') : todayStr()
    });

    showAlert(`Entrada registrada: +${quantity} unidades`, 'success');
    hideInventoryEntryModal();
    loadInventoryData();
}

async function viewProductMovements(productId) {
    const [movements, products] = await Promise.all([getInventoryMovements(), getProducts()]);
    const product = products.find(p => p.id === productId);
    if (!product) return showAlert('Producto no encontrado', 'error');

    const list = movements.filter(m => m.productId === productId).sort(dateDesc);

    const rows = list.length === 0
        ? `<tr><td colspan="6" class="empty-state"><i class="fas fa-exchange-alt"></i><p>No hay movimientos para este producto</p></td></tr>`
        : list.map(m => `<tr>
            <td>${esc(m.date)}</td>
            <td><span class="movement-badge ${getMovementTypeClass(m.type)}">${getMovementTypeText(m.type)}</span></td>
            <td>${m.quantity > 0 ? '+' : ''}${m.quantity}</td>
            <td>${m.previousStock}</td><td>${m.newStock}</td><td>${esc(m.reason)}</td></tr>`).join('');

    const content = `
        <h4><i class="fas fa-history"></i> Historial de Movimientos - ${esc(product.name)}</h4>
        <p><strong>Stock actual:</strong> ${product.stock} | <strong>Stock mínimo:</strong> ${product.minStock || 5}</p>
        <div class="table-responsive">
            <table class="table">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Cantidad</th><th>Stock Anterior</th><th>Stock Nuevo</th><th>Motivo</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>
        </div>`;

    document.getElementById('product-movements-modal')?.remove();
    document.body.insertAdjacentHTML('beforeend', `
        <div class="modal" id="product-movements-modal">
            <div class="modal-dialog modal-w900">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-history"></i> Historial de Movimientos</h3>
                        <button class="btn-close close-modal">&times;</button>
                    </div>
                    <div class="modal-body">${content}</div>
                    <div class="modal-footer"><button class="btn btn-danger" onclick="closeProductMovementsModal()">Cerrar</button></div>
                </div>
            </div>
        </div>`);
    document.getElementById('product-movements-modal').style.display = 'flex';
    setupModalClose('product-movements-modal');
}

function closeProductMovementsModal() {
    const modal = document.getElementById('product-movements-modal');
    if (modal) modal.style.display = 'none';
}

// === BADGES DEL MENÚ ===
async function updateAllBadges() {
    try {
        const sales = await getSales();

        const pending = sales.filter(isPending).length;
        const pendingBadge = document.getElementById('pending-sales-badge');
        if (pendingBadge) {
            pendingBadge.textContent = pending;
            pendingBadge.style.display = pending > 0 ? 'flex' : 'none';
        }

        const shipping = sales.filter(s => s.requiresShipping === true && s.shippingStatus === 'pending').length;
        const shippingBadge = document.getElementById('shipping-badge');
        if (shippingBadge) {
            shippingBadge.textContent = shipping;
            shippingBadge.style.display = shipping > 0 ? 'flex' : 'none';
        }
    } catch (error) {
        console.error('❌ Error actualizando badges:', error);
    }
}

// === ENVÍOS ===
async function loadShippingSection() {
    await loadShippingTable();
    await loadShippingStats();
    await loadShippingCities();
    await loadCitiesDistribution();
}

function getShippingStatusClass(status) {
    switch (status) {
        case 'pending': return 'status-pending';
        case 'preparing': return 'status-preparing';
        case 'transit': case 'sent': return 'status-transit';
        case 'delivered': return 'status-delivered';
        case 'cancelled': return 'status-cancelled';
        default: return 'status-pending';
    }
}

function getShippingStatusText(status) {
    switch (status) {
        case 'preparing': return 'Preparando';
        case 'transit': case 'sent': return 'En Tránsito';
        case 'delivered': return 'Enviado';
        case 'cancelled': return 'Cancelado';
        default: return 'Pendiente';
    }
}

async function loadShippingTable() {
    const [sales, clients, products] = await Promise.all([getSales(), getClients(), getProducts()]);
    const tbody = document.getElementById('shipping-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const shippingSales = sales.filter(s => s.requiresShipping === true);
    if (shippingSales.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state"><i class="fas fa-shipping-fast"></i><p>No hay envíos registrados</p></td></tr>`;
        return;
    }

    shippingSales.sort((a, b) => {
        if (a.shippingStatus === 'pending' && b.shippingStatus !== 'pending') return -1;
        if (a.shippingStatus !== 'pending' && b.shippingStatus === 'pending') return 1;
        return dateDesc(a, b);
    });

    shippingSales.forEach(sale => {
        const client = clients.find(c => c.id === sale.clientId);

        let statusText, statusClass, badgeIcon, isDisabled = false;
        switch (sale.shippingStatus) {
            case 'sent': case 'transit':
                statusText = 'EN TRÁNSITO'; statusClass = 'status-transit'; badgeIcon = 'fa-truck'; break;
            case 'delivered':
                statusText = 'ENVIADO ✓'; statusClass = 'status-delivered'; badgeIcon = 'fa-check-circle'; isDisabled = true; break;
            case 'cancelled':
                statusText = 'CANCELADO'; statusClass = 'status-cancelled'; badgeIcon = 'fa-times-circle'; isDisabled = true; break;
            default:
                statusText = 'PENDIENTE'; statusClass = 'status-pending'; badgeIcon = 'fa-clock';
        }

        const productsList = sale.items.map(item => {
            const product = products.find(p => p.id === item.productId);
            const img = product?.image
                ? `<img src="${esc(product.image)}" alt="${esc(item.name)}" class="shipping-product-image" onerror="this.style.display='none'">`
                : `<div class="shipping-product-icon"><i class="fas fa-box"></i></div>`;
            return `<div class="shipping-product-item">
                <div class="shipping-product-image-container">${img}</div>
                <div class="shipping-product-info">
                    <span class="shipping-product-name">${esc(item.name)}</span>
                    <span class="shipping-product-quantity">(${item.quantity})</span>
                </div></div>`;
        }).join('');

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>#${pad(sale.id)}</td>
            <td><div class="shipping-client-info"><strong>${esc(client ? client.name : 'N/A')}</strong><br><small>${esc(client ? client.phone || 'Sin teléfono' : '')}</small></div></td>
            <td><div class="shipping-products-summary"><div class="shipping-products-images">${productsList}</div></div></td>
            <td>${esc(sale.shippingCity || 'No especificada')}</td>
            <td>${esc(sale.shippingAddress || 'N/A')}</td>
            <td>${esc(sale.date || 'N/A')}</td>
            <td><div class="shipping-code"><strong>${esc(sale.shippingCode || '-')}</strong></div></td>
            <td>
                <span class="status-badge ${statusClass}"><i class="fas ${badgeIcon}"></i> ${statusText}</span>
                ${sale.shippingStatus === 'delivered' && sale.sentDate ? `<br><small class="sent-date">Enviado: ${esc(sale.sentDate)} ${esc(sale.sentTime || '')}</small>` : ''}
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-info btn-sm" onclick="showShippingDetails(${sale.id})"><i class="fas fa-eye"></i></button>
                    <button class="btn btn-success btn-sm" onclick="markAsSent(${sale.id})" ${isDisabled ? 'disabled' : ''}>
                        <i class="fas fa-check"></i> ${isDisabled ? 'Enviado' : 'Enviar'}
                    </button>
                </div>
            </td>`;
        tbody.appendChild(row);
    });
}

async function loadShippingStats() {
    const sales = await getSales();
    const shippingSales = sales.filter(s => s.requiresShipping === true);

    const pending = shippingSales.filter(s => s.shippingStatus === 'pending').length;
    const transit = shippingSales.filter(s => s.shippingStatus === 'sent' || s.shippingStatus === 'transit').length;
    const delivered = shippingSales.filter(s => s.shippingStatus === 'delivered').length;
    const cancelled = shippingSales.filter(s => s.shippingStatus === 'cancelled').length;

    // #total-delivered existe también en Ventas Pendientes: se busca dentro de Envíos
    const scopeSel = '#shipping-section';
    const set = (id, v) => { const el = scoped(scopeSel, id); if (el) el.textContent = v; };
    set('total-pending-shipping', pending);
    set('total-in-transit', transit);
    set('total-delivered', delivered);

    setText('count-all', shippingSales.length);
    setText('count-pending', pending);
    setText('count-transit', transit);
    setText('count-delivered', delivered);
    setText('count-cancelled', cancelled);

    const badge = document.getElementById('shipping-badge');
    if (badge) {
        badge.textContent = pending;
        badge.style.display = pending > 0 ? 'flex' : 'none';
    }
}

async function refreshShippingStats() {
    await loadShippingStats();
    await loadShippingTable();
}

function filterShipping(status) {
    document.querySelectorAll('.filter-buttons .btn').forEach(btn => btn.classList.remove('active'));
    const clicked = (typeof event !== 'undefined' && event && event.target) ? event.target.closest('.btn') : null;
    if (clicked) clicked.classList.add('active');

    document.querySelectorAll('#shipping-table-body tr').forEach(row => {
        const badge = row.querySelector('.status-badge');
        if (!badge) return;
        const cls = badge.className;
        const show = status === 'all' || cls.includes(status);
        row.style.display = show ? '' : 'none';
    });
}

function searchShipping() {
    const term = (document.getElementById('shipping-search')?.value || '').toLowerCase();
    document.querySelectorAll('#shipping-table-body tr').forEach(row => {
        if (row.querySelector('.empty-state')) return;
        row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
    });
}

function filterByCity() {
    const city = document.getElementById('shipping-city-filter').value;
    document.querySelectorAll('#shipping-table-body tr').forEach(row => {
        if (row.querySelector('.empty-state')) return;
        const cityCell = row.querySelector('td:nth-child(4)')?.textContent.trim() || ''; // columna Ciudad
        row.style.display = (city === 'all' || cityCell === city) ? '' : 'none';
    });
}

async function showShippingDetails(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return showAlert('Pedido no encontrado', 'error');
    const client = clients.find(c => c.id === sale.clientId);

    const statusText = getShippingStatusText(sale.shippingStatus).toUpperCase();
    const statusClass = getShippingStatusClass(sale.shippingStatus);

    document.getElementById('shipping-details-modal')?.remove();
    document.body.insertAdjacentHTML('beforeend', `
        <div class="modal" id="shipping-details-modal">
            <div class="modal-dialog modal-w600">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-shipping-fast"></i> Detalles del Pedido</h3>
                        <button class="btn-close close-modal">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="shipping-info-simple">
                            <div class="info-section">
                                <h4><i class="fas fa-user"></i> Cliente</h4>
                                <p><strong>Nombre:</strong> ${esc(client ? client.name : 'N/A')}</p>
                                <p><strong>Teléfono:</strong> ${esc(client ? client.phone || 'No registrado' : 'N/A')}</p>
                                <p><strong>Dirección:</strong> ${esc(sale.shippingAddress || 'N/A')}</p>
                                <p><strong>Ciudad:</strong> ${esc(sale.shippingCity || 'N/A')}</p>
                                ${sale.shippingReference ? `<p><strong>Referencia:</strong> ${esc(sale.shippingReference)}</p>` : ''}
                            </div>
                            <div class="info-section">
                                <h4><i class="fas fa-boxes"></i> Productos</h4>
                                <div class="products-list-simple">
                                    ${sale.items.map(item => `<div class="product-item-simple">
                                        <span class="product-name">${esc(item.name)}</span>
                                        <span class="product-quantity">${item.quantity} und.</span></div>`).join('')}
                                </div>
                            </div>
                            <div class="info-section">
                                <h4><i class="fas fa-qrcode"></i> Código de Identificación</h4>
                                <div class="code-display">
                                    <div class="code-value">${esc(sale.shippingCode || '-')}</div>
                                    <button class="btn btn-info btn-sm" onclick="copyShippingCode('${esc(sale.shippingCode || '')}')"><i class="fas fa-copy"></i> Copiar</button>
                                </div>
                                <small>Este código identifica el pedido para el cliente</small>
                            </div>
                            <div class="info-section">
                                <h4><i class="fas fa-info-circle"></i> Estado</h4>
                                <div class="status-info">
                                    <span class="status-badge ${statusClass}">${statusText}</span>
                                    ${sale.shippingStatus === 'delivered' && sale.sentDate ? `<p><small>Enviado el: ${esc(sale.sentDate)} ${esc(sale.sentTime || '')}</small></p>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        ${sale.shippingStatus === 'pending' ? `<button class="btn btn-success" onclick="markAsSent(${sale.id})"><i class="fas fa-check"></i> Marcar como Enviado</button>` : ''}
                        <button class="btn btn-danger" onclick="closeShippingModal()">Cerrar</button>
                    </div>
                </div>
            </div>
        </div>`);
    document.getElementById('shipping-details-modal').style.display = 'flex';
    setupModalClose('shipping-details-modal');
}

function closeShippingModal() {
    const modal = document.getElementById('shipping-details-modal');
    if (modal) modal.style.display = 'none';
}

function copyShippingCode(code) {
    navigator.clipboard.writeText(code).then(() => showAlert('✅ Código copiado: ' + code, 'success'));
}

async function markAsSent(saleId) {
    if (!confirm('¿Marcar este pedido como ENVIADO?\n\nEl botón se deshabilitará y mostrará el estado de ENVIADO.')) return;

    const sales = await getSales();
    const idx = sales.findIndex(s => s.id === saleId);
    if (idx === -1) return;

    sales[idx].shippingStatus = 'delivered';
    sales[idx].sentDate = todayStr();
    sales[idx].sentTime = new Date().toLocaleTimeString('es-PE');
    await saveSales(sales);

    showAlert('✅ Pedido marcado como ENVIADO.', 'success');
    closeShippingModal();
    loadShippingSection();
    updateAllBadges();
}

async function markAsPending(saleId) {
    if (!confirm('¿Volver a marcar este pedido como PENDIENTE?')) return;
    const sales = await getSales();
    const idx = sales.findIndex(s => s.id === saleId);
    if (idx === -1) return;

    sales[idx].shippingStatus = 'pending';
    delete sales[idx].sentDate;
    delete sales[idx].sentTime;
    await saveSales(sales);

    showAlert('✅ Pedido marcado como pendiente', 'success');
    loadShippingSection();
}

async function markMultipleAsShipped() {
    const ids = Array.from(document.querySelectorAll('.shipping-checkbox:checked')).map(cb => parseInt(cb.value));
    if (ids.length === 0) return showAlert('Seleccione al menos un envío', 'error');
    if (!confirm(`¿Marcar ${ids.length} envío(s) como ENVIADOS?`)) return;

    const sales = await getSales();
    ids.forEach(id => {
        const s = sales.find(x => x.id === id);
        if (s) {
            s.shippingStatus = 'delivered';
            s.sentDate = todayStr();
            s.sentTime = new Date().toLocaleTimeString('es-PE');
        }
    });
    await saveSales(sales);

    showAlert(`✅ ${ids.length} envío(s) marcados como enviados`, 'success');
    loadShippingSection();
}

function toggleSelectAllShipping() {
    const all = document.getElementById('select-all-shipping').checked;
    document.querySelectorAll('.shipping-checkbox').forEach(cb => { cb.checked = all; });
}

async function updateShippingStatus() {
    if (!currentShipping) return;
    const newStatus = document.getElementById('shipping-status-update').value;
    const updateDate = document.getElementById('status-update-date').value;
    const notes = document.getElementById('status-update-notes').value;

    const sales = await getSales();
    const idx = sales.findIndex(s => s.id === currentShipping.id);
    if (idx === -1) return;

    sales[idx].shippingStatus = newStatus;
    if (updateDate) sales[idx].statusUpdateDate = updateDate;
    sales[idx].shippingHistory = [...(sales[idx].shippingHistory || []), {
        date: todayStr(), status: newStatus, notes, user: 'Administrador'
    }];
    await saveSales(sales);

    showAlert('✅ Estado de envío actualizado', 'success');
    loadShippingSection();
    closeShippingModal();
}

async function loadShippingCities() {
    try {
        const cities = await getShippingCities();
        const filter = document.getElementById('shipping-city-filter');
        if (!filter) return;
        filter.innerHTML = '<option value="all">Todas las ciudades</option>';
        cities.forEach(city => {
            const opt = document.createElement('option');
            opt.value = city.name;
            opt.textContent = city.name;
            filter.appendChild(opt);
        });
    } catch (error) {
        console.error('❌ Error cargando ciudades:', error);
    }
}

async function loadCitiesDistribution() {
    const sales = await getSales();
    const container = document.getElementById('cities-distribution');
    if (!container) return;

    const stats = {};
    sales.filter(s => s.shippingCity).forEach(s => {
        if (!stats[s.shippingCity]) stats[s.shippingCity] = { count: 0, total: 0 };
        stats[s.shippingCity].count++;
        stats[s.shippingCity].total += s.total;
    });

    if (Object.keys(stats).length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No hay datos de distribución</p></div>';
        return;
    }

    container.innerHTML = '<h4>Estadísticas por Ciudad</h4><div class="cities-stats">' +
        Object.entries(stats).map(([city, s]) => `
            <div class="city-stat-item">
                <div class="city-name">${esc(city)}</div>
                <div class="city-stats"><span>${s.count} envío(s)</span><span>S/ ${money(s.total)}</span></div>
            </div>`).join('') + '</div>';
}

// --- Envío dentro de la pantalla de Ventas ---
function toggleShippingSection() {
    const check = document.getElementById('requires-shipping');
    const section = document.getElementById('shipping-info-section');
    if (!check || !section) return;

    if (check.checked) {
        section.classList.remove('hidden');
        loadShippingCitiesIntoSelect();
    } else {
        section.classList.add('hidden');
        document.getElementById('tracking-code-section')?.classList.add('hidden');
    }
}

async function loadShippingCitiesIntoSelect() {
    try {
        const cities = await getShippingCities();
        const select = document.getElementById('shipping-city');
        if (!select) return;
        select.innerHTML = '<option value="">Seleccione ciudad</option>';
        cities.filter(c => c.active).forEach(city => {
            const opt = document.createElement('option');
            opt.value = city.name;
            opt.textContent = `${city.name} - S/ ${money(city.cost)} (${city.time})`;
            opt.setAttribute('data-cost', city.cost);
            opt.setAttribute('data-time', city.time);
            select.appendChild(opt);
        });
    } catch (error) {
        console.error('❌ Error cargando ciudades de envío:', error);
    }
}

function calculateShippingCost() {
    const select = document.getElementById('shipping-city');
    if (!select) return;
    const opt = select.options[select.selectedIndex];
    const costEl = document.getElementById('shipping-cost-display');
    const timeEl = document.getElementById('shipping-time-display');

    if (opt && opt.value) {
        if (costEl) costEl.textContent = `S/ ${money(opt.getAttribute('data-cost'))}`;
        if (timeEl) timeEl.textContent = opt.getAttribute('data-time');
        generateTrackingCode();
    } else {
        if (costEl) costEl.textContent = 'S/ 0.00';
        if (timeEl) timeEl.textContent = '-';
        document.getElementById('tracking-code-section')?.classList.add('hidden');
    }
}

function generateTrackingCode() {
    const code = `TRK${Date.now().toString().slice(-8)}`;
    setText('generated-tracking-code', code);
    document.getElementById('tracking-code-section')?.classList.remove('hidden');
}

function copyTrackingCode() {
    const code = document.getElementById('generated-tracking-code').textContent;
    navigator.clipboard.writeText(code).then(() => showAlert('✅ Código copiado al portapapeles', 'success'));
}

function printTrackingCode() { showAlert('Funcionalidad de impresión en desarrollo', 'info'); }
function sendTrackingSMS() { showAlert('Funcionalidad de SMS en desarrollo', 'info'); }
function generateShippingLabel() { showAlert('Funcionalidad de etiqueta en desarrollo', 'info'); }
function exportShippingReport() { showAlert('📊 Función de exportación en desarrollo', 'info'); }

// --- Configuración de ciudades ---
async function showShippingConfigModal() {
    await loadCitiesList();
    document.getElementById('shipping-config-modal').style.display = 'flex';
}

function hideShippingConfigModal() {
    document.getElementById('shipping-config-modal').style.display = 'none';
}

async function loadCitiesList() {
    const cities = await getShippingCities();
    const container = document.getElementById('cities-list');
    if (!container) return;
    container.innerHTML = '';

    if (cities.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No hay ciudades configuradas</p></div>';
        return;
    }

    cities.forEach(city => {
        const el = document.createElement('div');
        el.className = 'city-item';
        el.innerHTML = `
            <div class="city-info">
                <strong>${esc(city.name)}</strong>
                <div class="city-details"><span>Costo: S/ ${money(city.cost)}</span><span>Tiempo: ${esc(city.time)}</span></div>
            </div>
            <div class="city-actions">
                <button class="btn btn-primary btn-sm" onclick="editCity(${city.id})"><i class="fas fa-edit"></i></button>
                <button class="btn btn-danger btn-sm" onclick="deleteCity(${city.id})"><i class="fas fa-trash"></i></button>
            </div>`;
        container.appendChild(el);
    });
    loadShippingCities();
}

async function addNewCity() {
    const name = document.getElementById('new-city-name').value.trim();
    const cost = parseFloat(document.getElementById('new-city-cost').value);
    const time = document.getElementById('new-city-time').value.trim();
    if (!name || !(cost > 0) || !time) return showAlert('Complete todos los campos', 'error');

    const cities = await getShippingCities();
    const newId = cities.length > 0 ? Math.max(...cities.map(c => c.id)) + 1 : 1;
    cities.push({ id: newId, name, cost, time, active: true });
    await saveShippingCities(cities);

    showAlert('✅ Ciudad agregada correctamente', 'success');
    ['new-city-name', 'new-city-cost', 'new-city-time'].forEach(id => { document.getElementById(id).value = ''; });
    loadCitiesList();
    loadShippingCitiesIntoSelect();
}

async function editCity(id) {
    const cities = await getShippingCities();
    const city = cities.find(c => c.id === id);
    if (!city) return;

    const cost = prompt(`Costo de envío para ${city.name} (S/):`, city.cost);
    if (cost === null) return;
    const time = prompt(`Tiempo de entrega para ${city.name}:`, city.time);
    if (time === null) return;

    const c = parseFloat(cost);
    if (!(c > 0) || !time.trim()) return showAlert('Valores inválidos', 'error');

    city.cost = c;
    city.time = time.trim();
    await saveShippingCities(cities);
    showAlert('✅ Ciudad actualizada', 'success');
    loadCitiesList();
    loadShippingCitiesIntoSelect();
}

async function deleteCity(id) {
    if (!confirm('¿Está seguro de eliminar esta ciudad?')) return;
    const cities = await getShippingCities();
    await saveShippingCities(cities.filter(c => c.id !== id));
    showAlert('✅ Ciudad eliminada', 'success');
    loadCitiesList();
    loadShippingCitiesIntoSelect();
}

function saveShippingConfig() {
    showAlert('✅ Configuración guardada correctamente', 'success');
    hideShippingConfigModal();
}

// === BOLETA / COMPROBANTE ===
async function showSaleReceipt(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return showAlert('Venta no encontrada', 'error');
    const client = clients.find(c => c.id === sale.clientId);
    if (!client) return showAlert('Cliente no encontrado', 'error');

    const paymentNames = { efectivo: 'EFECTIVO', tarjeta: 'TARJETA', transferencia: 'TRANSFERENCIA', yape: 'YAPE/PLIN' };
    const isSeparation = sale.status === 'Separado' || sale.status === 'Parcial';
    const receiptType = isSeparation ? 'COMPROBANTE DE SEPARACIÓN' : 'BOLETA ELECTRÓNICA';
    const receiptPrefix = isSeparation ? '' : 'B001';
    const hasShipping = sale.requiresShipping && sale.shippingCity;
    const hasDiscount = sale.discount && sale.discount.value > 0;

    const shippingInfo = hasShipping ? `
        <div class="shipping-section">
            <div class="section-header-compact"><i class="fas fa-shipping-fast"></i> INFORMACIÓN DE ENVÍO</div>
            <div class="shipping-details-compact">
                <div class="shipping-row">
                    <span><strong><i class="fas fa-map-marker-alt"></i> Ciudad:</strong> ${esc(sale.shippingCity)}</span>
                    <span><strong><i class="fas fa-location-dot"></i> Dirección:</strong> ${esc(sale.shippingAddress || 'N/A')}</span>
                </div>
                ${sale.shippingReference ? `<div class="shipping-row"><span><strong><i class="fas fa-signs-post"></i> Referencia:</strong> ${esc(sale.shippingReference)}</span></div>` : ''}
                ${sale.shippingPhone ? `<div class="shipping-row"><span><strong><i class="fas fa-phone"></i> Contacto:</strong> ${esc(sale.shippingPhone)}</span></div>` : ''}
                ${sale.shippingCode ? `<div class="shipping-row"><span><strong><i class="fas fa-qrcode"></i> Código:</strong> ${esc(sale.shippingCode)}</span></div>` : ''}
            </div>
        </div>` : '';

    const receiptHTML = `
        <div class="electronic-receipt" id="electronic-receipt">
            <div class="receipt-header">
                <div class="company-brand">
                    <div class="company-logo">
                        <img src="logo.png" alt="SkinBri Shop" onerror="this.style.display='none'">
                        <div class="logo-fallback">SB</div>
                    </div>
                    <div class="company-info">
                        <h1>SkinBri Shop</h1>
                        <p class="company-slogan">"Más que belleza, bienestar que sí puedes pagar."</p>
                        <div class="company-details">
                            <span><i class="fas fa-phone"></i>900 442 538 | 942 571 921</span>
                            <span><i class="fas fa-map-marker-alt"></i> Tarma – Junín</span>
                        </div>
                    </div>
                </div>
                <div class="receipt-badge">
                    <div class="badge-content">
                        <span>${receiptType}</span>
                        <div class="receipt-number">${receiptPrefix}-${pad(sale.id)}</div>
                    </div>
                </div>
            </div>

            <div class="receipt-meta">
                <div class="meta-grid">
                    <div class="meta-item"><label><i class="fas fa-calendar"></i> Fecha:</label><span>${esc(sale.date)}</span></div>
                    <div class="meta-item"><label><i class="fas fa-clock"></i> Hora:</label><span>${esc(sale.time || '-')}</span></div>
                    <div class="meta-item"><label><i class="fas fa-user-tie"></i> Vendedor:</label><span>Administrador</span></div>
                </div>
            </div>

            <div class="client-section">
                <div class="section-header-compact"><i class="fas fa-user"></i> DATOS DEL CLIENTE</div>
                <div class="client-details-compact">
                    <div class="client-row">
                        <span><strong>Nombre:</strong> ${esc(client.name)}</span>
                        <span><strong>DNI:</strong> ${esc(client.dni || 'N/A')}</span>
                    </div>
                    <div class="client-row">
                        <span><strong>Email:</strong> ${esc(client.email || 'No registrado')}</span>
                        <span><strong>Teléfono:</strong> ${esc(client.phone || 'No registrado')}</span>
                    </div>
                </div>
            </div>

            ${shippingInfo}

            <div class="products-section">
                <div class="section-header-compact"><i class="fas fa-shopping-cart"></i> DETALLE DE PRODUCTOS</div>
                <div class="products-table-container">
                    <table class="products-table-compact">
                        <thead><tr>
                            <th class="product-col">DESCRIPCIÓN</th><th class="qty-col">CANT.</th>
                            <th class="price-col">P. UNIT.</th><th class="total-col">TOTAL</th>
                        </tr></thead>
                        <tbody>
                            ${sale.items.map(item => `<tr>
                                <td class="product-name">${esc(item.name)}</td>
                                <td class="quantity">${item.quantity}</td>
                                <td class="unit-price">S/ ${money(item.price)}</td>
                                <td class="product-total">S/ ${money(item.total)}</td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="totals-section-compact">
                <div class="totals-grid-compact">
                    <div class="total-row"><span class="total-label">SUBTOTAL:</span><span class="total-value">S/ ${money(sale.subtotal)}</span></div>
                    ${hasDiscount ? `
                    <div class="total-row discount-row">
                        <span class="total-label">DESCUENTO:${sale.discount.reason ? `<br><small>${esc(sale.discount.reason)}</small>` : ''}</span>
                        <span class="total-value">- S/ ${money(sale.discount.value)}</span>
                    </div>` : ''}
                    <div class="total-row"><span class="total-label">IGV (0%):</span><span class="total-value">S/ 0.00</span></div>
                    <div class="total-row grand-total"><span class="total-label">TOTAL A PAGAR:</span><span class="total-value">S/ ${money(sale.total)}</span></div>
                    ${isSeparation ? `
                    <div class="total-row"><span class="total-label">ADELANTO:</span><span class="total-value">S/ ${money(sale.paidAmount)}</span></div>
                    <div class="total-row"><span class="total-label">SALDO PENDIENTE:</span><span class="total-value">S/ ${money(sale.pendingAmount)}</span></div>` : ''}
                </div>
            </div>

            <div class="receipt-footer-compact">
                <div class="payment-info">
                    <p><i class="fas fa-money-bill-wave"></i> <strong>Método de Pago:</strong> ${esc(paymentNames[sale.paymentMethod] || (sale.paymentMethod || '').toUpperCase())}</p>
                    <p><i class="fas fa-check-circle"></i> <strong>Estado:</strong>
                        <span class="sale-status ${isSeparation ? 'status-separado' : 'status-paid'}">${isSeparation ? 'SEPARADO' : 'PAGADO'}</span></p>
                    ${hasShipping ? `<p><i class="fas fa-truck"></i> <strong>Enviado a:</strong> ${esc(sale.shippingCity)}</p>` : ''}
                </div>
                <div class="legal-compact">
                    <p><strong>${isSeparation ? '¡Gracias por su separación!' : '¡Gracias por su compra!'}</strong></p>
                    ${hasDiscount ? `<p class="txt-ok"><i class="fas fa-check-circle"></i> ¡Descuento aplicado! Ahorro: S/ ${money(sale.discount.value)}</p>` : ''}
                    <p>Documento generado electrónicamente</p>
                    <p><strong>Conserve este comprobante</strong></p>
                </div>
            </div>
        </div>`;

    document.getElementById('receipt-content').innerHTML = receiptHTML;
    updateReceiptModalFooter(saleId);
    document.getElementById('sale-receipt-modal').style.display = 'flex';
}

function updateReceiptModalFooter(saleId) {
    const footer = document.querySelector('#sale-receipt-modal .modal-footer');
    if (!footer) return;
    footer.innerHTML = `
        <button class="btn btn-success" onclick="downloadReceipt(${saleId})"><i class="fas fa-file-pdf"></i> Descargar PDF</button>
        <button class="btn btn-primary" onclick="printReceipt()"><i class="fas fa-print"></i> Imprimir</button>
        <button class="btn btn-whatsapp" onclick="sendReceiptByWhatsApp(${saleId})"><i class="fab fa-whatsapp"></i> Enviar por WhatsApp</button>
        <button class="btn btn-danger" onclick="closeReceiptModal()"><i class="fas fa-times"></i> Cerrar</button>`;
}

async function sendReceiptByWhatsApp(saleId) {
    const [sales, clients] = await Promise.all([getSales(), getClients()]);
    const sale = sales.find(s => s.id === saleId);
    const client = sale && clients.find(c => c.id === sale.clientId);

    if (!client || !client.phone) return showAlert('❌ El cliente no tiene número de teléfono registrado', 'error');

    let digits = client.phone.replace(/\D/g, '');
    if (!(digits.startsWith('51') && digits.length === 11)) digits = '51' + digits;

    const message = `Hola ${client.name}, aquí tienes tu comprobante de compra de SkinBri Shop.\n\n` +
        `*Venta #${pad(sale.id)}*\nTotal: S/ ${money(sale.total)}\nFecha: ${sale.date}\n\n¡Gracias por tu preferencia! 🛍️`;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(message)}`, '_blank');
    showAlert('✅ Abriendo WhatsApp... Adjunta la boleta descargada', 'success');
}

function printReceipt() {
    const receipt = document.getElementById('electronic-receipt');
    if (!receipt) return showAlert('No hay recibo para imprimir', 'error');

    const w = window.open('', '_blank');
    if (!w) return showAlert('El navegador bloqueó la ventana. Permite ventanas emergentes.', 'error');

    w.document.write(`<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Boleta SkinBri Shop</title>
    <link rel="stylesheet" href="${new URL('style.css?v=7', location.href).href}">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        @media print {
            body { margin: 0 !important; padding: 10px !important; background: white !important; }
            .electronic-receipt { box-shadow: none !important; border: 1px solid #000 !important; margin: 0 auto !important; }
            .btn, .action-buttons, .modal-footer { display: none !important; }
            @page { margin: 10mm; size: A4; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
        @media screen { body { margin: 20px; } }
    </style>
</head>
<body>
    ${receipt.outerHTML}
    <script>
        window.onload = function () {
            window.print();
            setTimeout(function () { window.close(); }, 1000);
        };
    <\/script>
</body>
</html>`);
    w.document.close();
}

async function downloadReceipt(saleId) {
    let el = null;
    let original = null;
    try {
        showAlert('🔄 Generando boleta PDF...', 'info');
        await showSaleReceipt(saleId);
        await ensurePdfLibs();
        await new Promise(r => setTimeout(r, 400)); // deja renderizar logo y estilos

        el = document.getElementById('electronic-receipt');
        if (!el) return showAlert('❌ No se pudo generar la boleta', 'error');

        original = { width: el.style.width, margin: el.style.margin };
        el.style.width = '160mm';
        el.style.margin = '0 auto';

        const canvas = await html2canvas(el, { scale: 1.5, useCORS: true, logging: false, backgroundColor: '#ffffff' });

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();

        let imgW = 150;
        let imgH = (canvas.height * imgW) / canvas.width;
        const maxH = pageH - 20;
        if (imgH > maxH) { imgW = (maxH * imgW) / imgH; imgH = maxH; }

        pdf.addImage(canvas, 'PNG', (pageW - imgW) / 2, 10, imgW, imgH);
        pdf.save(`boleta-${pad(saleId)}.pdf`);
        showAlert('✅ Boleta descargada correctamente', 'success');
    } catch (error) {
        console.error('Error:', error);
        showAlert('❌ Error al descargar: ' + error.message, 'error');
    } finally {
        if (el && original) { el.style.width = original.width; el.style.margin = original.margin; }
    }
}

function closeReceiptModal() {
    const modal = document.getElementById('sale-receipt-modal');
    if (modal) modal.style.display = 'none';
}

// Un solo listener global (antes se agregaba uno nuevo en cada boleta abierta)
function setupReceiptModalESC() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeReceiptModal();
            ['pending-payment-modal', 'shipping-details-modal', 'product-movements-modal'].forEach(id => {
                const m = document.getElementById(id);
                if (m) m.style.display = 'none';
            });
        }
    });
}

// === REPORTES ===
async function loadReportsSection() {
    await loadReportsData();
    setupDateChangeListeners();
}

async function loadReportsData() {
    try {
        const [sales, products, clients] = await Promise.all([getSales(), getProducts(), getClients()]);
        const period = document.getElementById('report-period')?.value || 'month';
        const filtered = filterSalesByPeriod(sales, period);

        updateReportStats(filtered);
        updateTopProductsTable(filtered);
        updateCategorySalesTable(filtered, products);
        updateTopClientsTable(filtered, clients);
        updateReportStockAlerts(products);
        updateCharts(filtered);
    } catch (error) {
        console.error('❌ Error cargando reportes:', error);
        showAlert('Error al cargar los reportes: ' + error.message, 'error');
    }
}

function filterSalesByPeriod(sales, period) {
    const now = new Date();
    let start = startOfDay(now);
    let end = null;

    switch (period) {
        case 'today': break;
        case 'week': start.setDate(start.getDate() - 7); break;
        case 'month': start.setMonth(start.getMonth() - 1); break;
        case 'quarter': start.setMonth(start.getMonth() - 3); break;
        case 'year': start.setFullYear(start.getFullYear() - 1); break;
        case 'custom': {
            const s = parseDate(document.getElementById('start-date')?.value);
            const e = parseDate(document.getElementById('end-date')?.value);
            if (s && e) { start = s; end = e; }
            break;
        }
    }

    return sales.filter(sale => {
        const d = parseDate(sale.date);
        return d && d >= start && (!end || d <= end);
    });
}

function updateReportStats(sales) {
    const revenue = sales.reduce((s, x) => s + (parseFloat(x.total) || 0), 0);
    const sold = sales.reduce((s, x) => s + (x.items || []).reduce((a, i) => a + (parseInt(i.quantity) || 0), 0), 0);
    setText('total-revenue', `S/ ${money(revenue)}`);
    setText('total-sales-count', sales.length);
    setText('total-products-sold', sold);
    setText('unique-clients', new Set(sales.map(s => s.clientId)).size);
}

function updateTopProductsTable(sales) {
    const map = {};
    sales.forEach(sale => (sale.items || []).forEach(item => {
        if (!map[item.productId]) map[item.productId] = { name: item.name, quantity: 0, revenue: 0 };
        map[item.productId].quantity += parseInt(item.quantity) || 0;
        map[item.productId].revenue += parseFloat(item.total) || 0;
    }));

    const top = Object.values(map).sort((a, b) => b.quantity - a.quantity).slice(0, 10);
    const totalRevenue = top.reduce((s, p) => s + p.revenue, 0);

    const tbody = document.getElementById('top-products-body');
    if (!tbody) return;
    tbody.innerHTML = top.map(p => `<tr>
        <td>${esc(p.name)}</td><td>${p.quantity}</td><td>S/ ${money(p.revenue)}</td>
        <td>${totalRevenue > 0 ? ((p.revenue / totalRevenue) * 100).toFixed(1) : 0}%</td></tr>`).join('');
}

function updateCategorySalesTable(sales, products) {
    const cats = {};
    sales.forEach(sale => (sale.items || []).forEach(item => {
        const product = products.find(p => p.id === item.productId);
        if (!product) return;
        const c = product.category || 'Sin Categoría';
        if (!cats[c]) cats[c] = { sales: 0, revenue: 0, products: 0 };
        cats[c].sales++;
        cats[c].revenue += parseFloat(item.total) || 0;
        cats[c].products += parseInt(item.quantity) || 0;
    }));

    const tbody = document.getElementById('category-sales-body');
    if (!tbody) return;
    tbody.innerHTML = Object.entries(cats).sort(([, a], [, b]) => b.revenue - a.revenue).map(([c, d]) => `<tr>
        <td>${esc(c)}</td><td>${d.sales}</td><td>S/ ${money(d.revenue)}</td><td>${d.products}</td></tr>`).join('');
}

function updateTopClientsTable(sales, clients) {
    const stats = {};
    sales.forEach(sale => {
        if (!stats[sale.clientId]) stats[sale.clientId] = { purchases: 0, totalSpent: 0, lastPurchase: sale.date };
        const s = stats[sale.clientId];
        s.purchases++;
        s.totalSpent += parseFloat(sale.total) || 0;
        if ((parseDate(sale.date) || 0) > (parseDate(s.lastPurchase) || 0)) s.lastPurchase = sale.date;
    });

    const top = Object.entries(stats).map(([id, s]) => {
        const client = clients.find(c => c.id === parseInt(id));
        return { name: client ? client.name : 'Cliente No Encontrado', ...s };
    }).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 10);

    const tbody = document.getElementById('top-clients-body');
    if (!tbody) return;
    tbody.innerHTML = top.map(c => `<tr>
        <td>${esc(c.name)}</td><td>${c.purchases}</td><td>S/ ${money(c.totalSpent)}</td><td>${esc(c.lastPurchase)}</td></tr>`).join('');
}

function updateReportStockAlerts(products) {
    const container = document.getElementById('stock-alerts-container');
    if (!container) return;

    const low = products.filter(p => {
        const s = parseInt(p.stock) || 0;
        return s > 0 && s <= (parseInt(p.minStock) || 5);
    });
    const out = products.filter(p => (parseInt(p.stock) || 0) === 0);

    if (low.length === 0 && out.length === 0) {
        container.innerHTML = `<div class="alert alert-success"><i class="fas fa-check-circle"></i> <strong>¡Todo en orden!</strong> No hay productos con stock crítico.</div>`;
        return;
    }

    let html = '';
    if (out.length > 0) {
        html += `<div class="alert alert-error"><i class="fas fa-times-circle"></i>
            <strong>Productos Sin Stock (${out.length})</strong><ul>
            ${out.slice(0, 5).map(p => `<li>${esc(p.name)} - Stock: ${p.stock}</li>`).join('')}
            ${out.length > 5 ? `<li>... y ${out.length - 5} más</li>` : ''}</ul></div>`;
    }
    if (low.length > 0) {
        html += `<div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i>
            <strong>Productos con Stock Bajo (${low.length})</strong><ul>
            ${low.slice(0, 5).map(p => `<li>${esc(p.name)} - Stock: ${p.stock} (Mínimo: ${p.minStock || 5})</li>`).join('')}
            ${low.length > 5 ? `<li>... y ${low.length - 5} más</li>` : ''}</ul></div>`;
    }
    container.innerHTML = html;
}

function updateCharts(sales) {
    updateSalesChart(sales);
    updatePaymentMethodsChart(sales);
}

function updateSalesChart(sales) {
    const canvas = document.getElementById('sales-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (window.salesChart) window.salesChart.destroy();

    const daily = {};
    sales.forEach(sale => {
        const d = parseDate(sale.date);
        if (!d) return;
        const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        daily[key] = (daily[key] || 0) + (parseFloat(sale.total) || 0);
    });
    const keys = Object.keys(daily).sort(); // ISO: orden cronológico real
    const labels = keys.map(k => k.split('-').reverse().join('/'));

    window.salesChart = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Ventas Diarias (S/)',
                data: keys.map(k => daily[k]),
                borderColor: '#0f9d8a',
                backgroundColor: 'rgba(15, 157, 138, 0.1)',
                borderWidth: 2, fill: true, tension: 0.4
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: 'Tendencia de Ventas' } },
            scales: { y: { beginAtZero: true, ticks: { callback: v => 'S/ ' + v } } }
        }
    });
}

function updatePaymentMethodsChart(sales) {
    const canvas = document.getElementById('payment-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (window.paymentChart) window.paymentChart.destroy();

    const methods = {};
    sales.forEach(sale => {
        const m = sale.paymentMethod || 'efectivo';
        methods[m] = (methods[m] || 0) + (parseFloat(sale.total) || 0);
    });

    window.paymentChart = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: Object.keys(methods).map(m => m.toUpperCase()),
            datasets: [{
                data: Object.values(methods),
                backgroundColor: ['#0f9d8a', '#3896f0', '#e74c3c', '#f39c12', '#9b59b6'],
                borderWidth: 2, borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' },
                title: { display: true, text: 'Distribución por Método de Pago' }
            }
        }
    });
}

function changeReportType() {
    loadReportsData();
}

let reportListenersBound = false;
function setupDateChangeListeners() {
    if (reportListenersBound) return; // evita listeners duplicados cada vez que se abre Reportes
    const periodSelect = document.getElementById('report-period');
    const customRange = document.getElementById('custom-date-range');
    if (!periodSelect || !customRange) return;
    reportListenersBound = true;

    periodSelect.addEventListener('change', function () {
        customRange.style.display = this.value === 'custom' ? 'block' : 'none';
        if (this.value !== 'custom') loadReportsData();
    });
    document.getElementById('start-date')?.addEventListener('change', loadReportsData);
    document.getElementById('end-date')?.addEventListener('change', loadReportsData);
}

function refreshReports() {
    loadReportsData();
    showAlert('Reportes actualizados correctamente', 'success');
}

function generateReport() {
    showAlert('Función de exportación PDF en desarrollo', 'info');
}

function initializeReportDates() {
    const today = new Date().toISOString().split('T')[0];
    const last = new Date();
    last.setMonth(last.getMonth() - 1);
    const startEl = document.getElementById('start-date');
    const endEl = document.getElementById('end-date');
    if (startEl) startEl.value = last.toISOString().split('T')[0];
    if (endEl) endEl.value = today;
}

console.log('✅ Sistema de ventas cargado correctamente');