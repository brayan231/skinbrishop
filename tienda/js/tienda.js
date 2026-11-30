/* =====================================================
   SKINBRI SHOP — JAVASCRIPT COMPARTIDO
   Archivo: js/tienda.js

   FUNCIONES:
   - Productos y categorías (Firebase)
   - Carrito de compras
   - Contador global del carrito
   - Página carrito.html
   - Utilidades y notificaciones
   - Pestañas de rutina de skincare
   - Checkout y pedidos por WhatsApp
   - Página catálogo.html (filtros, orden, favoritos, vista rápida)
===================================================== */

'use strict';


/* =====================================================
   1. CONFIGURACIÓN
===================================================== */

const CART_KEY = 'tienda-cart';


/* =====================================================
   2. OBJETO PRINCIPAL DE LA TIENDA
===================================================== */

const Tienda = {

    /* ---------- PRODUCTOS ---------- */

    async getProducts() {
        if (typeof db === 'undefined') return [];

        const snap = await db.ref('products').once('value');
        const data = snap.val();

        return data ? Object.values(data).filter(Boolean) : [];
    },


    /* ---------- CATÁLOGO NORMALIZADO (para catalogo.html) ---------- */

    async getCatalog() {

        /* Convierte un producto de Firebase (nombres en español o inglés) a un formato único */

        /* Marcas conocidas: si el producto no trae marca, se detecta por el nombre */

        const MARCAS = ['COSRX', 'Beauty of Joseon', 'Skin1004', 'Round Lab', 'Isntree', 'Anua', 'Torriden', 'Numbuzin', 'Medicube', 'Mixsoon', 'Innisfree', 'Laneige', 'Etude', 'Missha', 'Some By Mi', 'Purito', 'Klairs', 'Axis-Y', 'Haruharu', 'Abib', 'Tocobo', 'Skinfood', 'Dr. Althea', 'Mary&May', 'Rom&nd', 'Heimish', 'Goodal', 'Dalba'];

        const sinTildes = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        const detectarMarca = p => {

            const campo = p.brand || p.marca || p.brandName || p.fabricante || p.brand_name;

            if (campo && String(campo).trim()) return String(campo).trim();

            const nombre = sinTildes(p.name || p.nombre || p.title);

            const hallada = MARCAS.find(m => new RegExp('(^|[^a-z0-9])' + sinTildes(m).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(nombre));

            return hallada || '';
        };

        const normalizar = (p, key) => {

            let regular = Number(p.price ?? p.precio ?? 0) || 0;
            let sale = Number(p.salePrice ?? p.precioOferta ?? p.offerPrice ?? p.sale ?? 0) || 0;
            const anterior = Number(p.oldPrice ?? p.precioAnterior ?? 0) || 0;
            // Sistema VSB: price = precio actual, oldPrice = precio anterior (tachado)
            if (anterior > regular && regular > 0) { sale = regular; regular = anterior; }
            const oferta = sale > 0 && sale < regular;
            const stock = Number(p.stock ?? p.cantidad ?? 1);

            return {
                id: String(p.id ?? p.productId ?? key),
                name: String(p.name || p.title || p.nombre || 'Producto'),
                category: String(p.category || p.categoria || 'Otros').split('/')[0].trim() || 'Otros',
                /* NUEVO: subcategoría opcional guardada en Firebase (ej. "serums") */
                subcategory: String(p.subcategory || p.subcategoria || ''),
                brand: detectarMarca(p),
                regular,
                sale: oferta ? sale : 0,
                price: oferta ? sale : regular,
                stock: Number.isFinite(stock) ? stock : 0,
                image: String(p.image || p.imagen || p.foto || (Array.isArray(p.images) ? p.images[0] : '') || ''),
                description: String(p.description || p.descripcion || ''),
                model: String(p.model || ''),
                ingredients: Array.isArray(p.ingredients) ? p.ingredients.join(', ') : String(p.ingredients || ''),
                usage: String(p.usage || ''),
                volume: String(p.volume || ''),
                concern: String(p.concern || ''),
                saleType: String(p.saleType || 'stock'),
                preorderEta: String(p.preorderEta || ''),
                preorderNote: String(p.preorderNote || ''),
                tiktok: String(p.tiktok || ''),
                skin: [].concat(p.tipoPiel ?? p.tipo_piel ?? p.tiposPiel ?? p.skin ?? p.skinType ?? p.skinTypes ?? p.tipoDePiel ?? p.piel ?? [])
                    .flatMap(v => (v && typeof v === 'object') ? Object.values(v) : [v])
                    .map(v => String(v).trim())
                    .filter(Boolean),
                tags: [].concat(p.tags ?? p.etiquetas ?? p.beneficios ?? p.concern ?? p.ingredients ?? p.ingredientes ?? [])
                    .flatMap(v => (v && typeof v === 'object') ? Object.values(v) : [v])
                    .join(' '),
                isNew: !!(p.isNew || p.new || p.nuevo || p.esNuevo),
                date: Number(p.createdAt || p.date || p.fecha || 0) || 0
            };
        };

        const valido = p => p && typeof p === 'object' &&
            (p.name || p.nombre || p.title) &&
            p.active !== false && p.activo !== false && p.status !== 'inactive';

        try {

            /* 1) Lista que ya cargó el header (una sola conexión a Firebase) */

            if (typeof window.sbProductos === 'function') {

                const lista = await window.sbProductos();

                if (Array.isArray(lista) && lista.length) {
                    return lista.filter(valido).map((p, i) => normalizar(p, i));
                }
            }

            /* 2) Si el header no la tiene, se lee directo con la variable global db */

            if (typeof db === 'undefined') return [];

            const snap = await Promise.race([
                db.ref('products').once('value'),
                new Promise((_, no) => setTimeout(() => no(new Error('Firebase no respondió')), 8000))
            ]);

            const data = snap.val() || {};

            return Object.entries(data)
                .filter(([, p]) => valido(p))
                .map(([key, p]) => normalizar(p, key));

        } catch (error) {
            console.error('[SkinBri] Catálogo:', error);
            return [];
        }
    },


    /* ---------- TIPOS DE PIEL ---------- */

    SKIN: {
        grasa: { t: 'Piel grasa', k: ['piel grasa', 'grasa', 'oleosa', 'sebo', 'poros', 'control de brillo', 'oil control'] },
        seca: { t: 'Piel seca', k: ['piel seca', 'seca', 'sequedad', 'nutritiva', 'hidratacion intensa'] },
        mixta: { t: 'Piel mixta', k: ['piel mixta', 'mixta', 'mixed'] },
        sensible: { t: 'Piel sensible', k: ['piel sensible', 'sensible', 'calmante', 'calmar', 'irritacion', 'centella', 'cica'] },
        acne: { t: 'Piel con acné', k: ['acne', 'imperfecciones', 'granitos', 'salicilico', 'bha', 'tea tree', 'anti acne'] },
        luminosidad: { t: 'Luminosidad', k: ['luminosidad', 'luminosa', 'glow', 'manchas', 'vitamina c', 'niacinamida', 'iluminador', 'brillo natural'] }
    },

    /* ¿El producto sirve para este tipo de piel?
       1) Si el producto tiene el dato guardado (tipoPiel, skinType...), solo cuenta ese dato.
       2) Si no, se busca en nombre, descripción, categoría y etiquetas. */

    matchesSkin(product, tipo) {

        const def = this.SKIN[tipo];

        if (!def) return true;

        const limpiar = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        const palabra = (texto, k) => new RegExp('(^|[^a-z0-9])' + k.replace(/ /g, '[^a-z0-9]+') + '([^a-z0-9]|$)').test(texto);

        const explicito = limpiar((product.skin || []).join(' | '));

        if (explicito) return def.k.some(k => palabra(explicito, limpiar(k))) || explicito.includes(tipo) || explicito.includes('toda');

        const texto = limpiar(`${product.name} ${product.category} ${product.description} ${product.tags || ''}`);

        return def.k.some(k => palabra(texto, limpiar(k)));
    },


    /* ---------- CATEGORÍAS ---------- */

    async getCategories() {
        const snap = await db.ref('categories').once('value');
        const data = snap.val();

        return data ? Object.values(data) : [];
    },


    /* ---------- FORMATO DE PRECIO ---------- */

    formatPrice(n) {
        return 'S/ ' + Number(n || 0).toFixed(2);
    },


    /* ---------- OBTENER CARRITO ---------- */

    getCart() {
        try {
            const cart = JSON.parse(localStorage.getItem(CART_KEY));

            return Array.isArray(cart) ? cart : [];

        } catch (error) {
            return [];
        }
    },


    /* ---------- GUARDAR CARRITO ---------- */

    saveCart(cart) {
        if (!Array.isArray(cart)) return;

        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            this.toast('No se pudo guardar el carrito', { tipo: 'error' });
            return;
        }

        const count = cart.reduce(
            (total, item) => total + Number(item.qty || 0),
            0
        );

        window.dispatchEvent(
            new CustomEvent('cart-updated', {
                detail: { count }
            })
        );

        window.dispatchEvent(new Event('sb:cart'));
    },


    /* ---------- AGREGAR PRODUCTO ---------- */
    /* Devuelve true si se agregó, false si no. */

    addToCart(product, qty = 1) {

        if (!product || product.id == null) return false;

        const cart = this.getCart();

        const quantity = Math.max(1, Number(qty) || 1);

        const index = cart.findIndex(
            item => String(item.id) === String(product.id)
        );

        const enCarrito = index >= 0 ? Number(cart[index].qty || 0) : 0;

        const limite = Number.isFinite(Number(product.stock)) && product.stock !== undefined && product.stock !== null
            ? Number(product.stock)
            : Infinity;

        if (limite !== Infinity && enCarrito + quantity > limite) {

            this.toast(
                limite <= 0
                    ? 'Producto agotado'
                    : `Solo quedan ${limite} unidades (ya tienes ${enCarrito} en el carrito)`,
                { tipo: 'error' }
            );

            return false;
        }

        if (index >= 0) {

            cart[index].qty = enCarrito + quantity;

        } else {

            const imagen = product.image || product.imagen || null;

            cart.push({
                id: product.id,
                name: product.name || product.title || 'Producto',
                price: Number(product.price || product.precio || 0),
                /* No guardamos imágenes base64: llenan el almacenamiento */
                image: typeof imagen === 'string' && /^https?:\/\//.test(imagen) && imagen.length < 500 ? imagen : null,
                qty: quantity
            });

        }

        this.saveCart(cart);

        this.toast(
            `${product.name || product.title || 'Producto'} agregado al carrito`,
            {
                accion: {
                    texto: 'Ver carrito',
                    fn: () => typeof window.sbAbrirCarrito === 'function'
                        ? window.sbAbrirCarrito()
                        : (location.href = 'carrito.html')
                }
            }
        );

        return true;
    },


    /* ---------- FAVORITOS ---------- */

    getFavs() {

        if (window.sbFavoritos) return window.sbFavoritos.lista().map(String);

        try {
            const lista = JSON.parse(localStorage.getItem('skinbri_favoritos'));
            return Array.isArray(lista) ? lista.map(String) : [];
        } catch (error) {
            return [];
        }
    },

    /* Devuelve true si queda como favorito, false si se quitó. */

    toggleFav(id) {

        id = String(id);

        if (window.sbFavoritos) {
            window.sbFavoritos.alternar(id);
            return window.sbFavoritos.tiene(id);
        }

        let lista = this.getFavs();

        const quedo = !lista.includes(id);

        lista = quedo ? [...lista, id] : lista.filter(f => f !== id);

        try { localStorage.setItem('skinbri_favoritos', JSON.stringify(lista)); } catch (error) {}

        window.dispatchEvent(new Event('sb:fav'));

        return quedo;
    },


    /* ---------- ELIMINAR PRODUCTO ---------- */

    removeFromCart(id) {

        const cart = this.getCart().filter(
            item => String(item.id) !== String(id)
        );

        this.saveCart(cart);
    },


    /* ---------- ACTUALIZAR CANTIDAD ---------- */

    updateQty(id, qty) {

        const cart = this.getCart();

        const item = cart.find(
            product => String(product.id) === String(id)
        );

        if (!item) return;

        item.qty = Math.max(1, Number(qty) || 1);

        this.saveCart(cart);
    },


    /* ---------- VACIAR CARRITO ---------- */

    clearCart() {
        this.saveCart([]);
    },


    /* ---------- CONTAR PRODUCTOS ---------- */

    cartCount() {

        return this.getCart().reduce(
            (total, item) => total + Number(item.qty || 0),
            0
        );
    },


    /* ---------- TOTAL DEL CARRITO ---------- */

    cartTotal() {

        return this.getCart().reduce(
            (total, item) =>
                total +
                Number(item.price || 0) *
                Number(item.qty || 0),
            0
        );
    },


    /* ---------- NOTIFICACIONES ---------- */

    toast(message, opciones = {}) {

        const existing = document.querySelector('.tienda-toast');

        if (existing) existing.remove();

        const toast = document.createElement('div');

        toast.className = 'tienda-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');

        const texto = document.createElement('span');
        texto.textContent = message;
        toast.appendChild(texto);

        if (opciones.accion) {

            const boton = document.createElement('button');

            boton.type = 'button';
            boton.textContent = opciones.accion.texto;

            boton.style.cssText = `
                background: transparent;
                border: 0;
                color: #ffc2d6;
                font: inherit;
                font-weight: 700;
                text-decoration: underline;
                cursor: pointer;
                padding: 0;
                margin-left: 14px;
            `;

            boton.addEventListener('click', () => {
                toast.remove();
                opciones.accion.fn();
            });

            toast.appendChild(boton);
        }

        toast.style.cssText = `
            position: fixed;
            bottom: 90px;
            left: 50%;
            transform: translateX(-50%);
            background: ${opciones.tipo === 'error' ? '#8f2d4a' : '#30272b'};
            color: #fff;
            padding: 12px 20px;
            border-radius: 30px;
            font-size: 13px;
            z-index: 99999;
            box-shadow: 0 5px 20px rgba(0,0,0,.16);
            max-width: calc(100% - 32px);
            text-align: center;
        `;

        document.body.appendChild(toast);

        setTimeout(() => toast.remove(), opciones.accion ? 4500 : 2500);
    }

};


/* Disponible globalmente para otros scripts */

window.Tienda = Tienda;


/* =====================================================
   3. UTILIDAD PARA PROTEGER TEXTO HTML
===================================================== */

function tiendaEscapeHTML(value) {

    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);

}


/* =====================================================
   4. CONTADOR GLOBAL DEL CARRITO
===================================================== */

function initCartCounter() {

    window.dispatchEvent(
        new CustomEvent('cart-updated', {
            detail: {
                count: Tienda.cartCount()
            }
        })
    );

}


/* =====================================================
   5. PÁGINA DEL CARRITO
===================================================== */

function initCartPage() {

    const page = document.querySelector('.cart-page');

    if (!page) return;

    const itemsContainer = document.getElementById('cart-items');
    const emptyContainer = document.getElementById('cart-empty');
    const summaryContainer = document.getElementById('cart-summary');

    const countElement = document.getElementById('cart-item-count');
    const subtotalElement = document.getElementById('cart-subtotal');
    const totalElement = document.getElementById('cart-total');

    const checkoutButton = document.getElementById('cart-checkout');


    if (
        !itemsContainer ||
        !emptyContainer ||
        !summaryContainer ||
        !countElement ||
        !subtotalElement ||
        !totalElement
    ) {

        console.error(
            'Carrito: faltan elementos necesarios en el HTML.'
        );

        return;
    }


    /* ---------- DIBUJAR CARRITO ---------- */

    function render() {

        const cart = Tienda.getCart();

        const count = Tienda.cartCount();

        countElement.textContent =
            `${count} ${count === 1 ? 'producto' : 'productos'}`;

        itemsContainer.innerHTML = '';


        /* Carrito vacío */

        if (cart.length === 0) {

            emptyContainer.hidden = false;
            summaryContainer.hidden = true;

            subtotalElement.textContent = Tienda.formatPrice(0);
            totalElement.textContent = Tienda.formatPrice(0);

            return;
        }


        emptyContainer.hidden = true;
        summaryContainer.hidden = false;


        /* Productos */

        cart.forEach(item => {

            const id = tiendaEscapeHTML(item.id);
            const name = tiendaEscapeHTML(item.name || 'Producto');

            const image = item.image
                ? tiendaEscapeHTML(item.image)
                : '';

            const price = Number(item.price || 0);
            const qty = Math.max(1, Number(item.qty || 1));

            const article = document.createElement('article');

            article.className = 'cart-product';

            article.innerHTML = `
                <div class="cart-product-image">
                    ${
                        image
                            ? `<img src="${image}" alt="${name}" loading="lazy">`
                            : `<span class="cart-no-image">Producto</span>`
                    }
                </div>

                <div class="cart-product-info">

                    <h3>${name}</h3>

                    <span class="cart-product-price">
                        ${Tienda.formatPrice(price)}
                    </span>

                    <div class="cart-product-actions">

                        <div class="cart-quantity" aria-label="Cantidad">

                            <button
                                type="button"
                                class="cart-qty-button"
                                data-action="decrease"
                                data-id="${id}"
                                aria-label="Disminuir cantidad"
                                ${qty <= 1 ? 'disabled' : ''}
                            >−</button>

                            <span class="cart-qty-value">${qty}</span>

                            <button
                                type="button"
                                class="cart-qty-button"
                                data-action="increase"
                                data-id="${id}"
                                aria-label="Aumentar cantidad"
                            >+</button>

                        </div>

                        <button
                            type="button"
                            class="cart-remove-button"
                            data-action="remove"
                            data-id="${id}"
                        >
                            Eliminar
                        </button>

                    </div>

                </div>

                <div class="cart-product-total">
                    ${Tienda.formatPrice(price * qty)}
                </div>
            `;

            itemsContainer.appendChild(article);

        });


        /* Resumen de compra */

        const subtotal = Tienda.cartTotal();

        subtotalElement.textContent = Tienda.formatPrice(subtotal);
        totalElement.textContent = Tienda.formatPrice(subtotal);

    }


    /* ---------- BOTONES DE CANTIDAD Y ELIMINAR ---------- */

    itemsContainer.addEventListener('click', event => {

        const button = event.target.closest('[data-action]');

        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        const item = Tienda.getCart().find(
            product => String(product.id) === String(id)
        );

        if (!item) return;


        if (action === 'increase') {

            Tienda.updateQty(
                item.id,
                Number(item.qty) + 1
            );

        }


        if (action === 'decrease') {

            if (Number(item.qty) > 1) {

                Tienda.updateQty(
                    item.id,
                    Number(item.qty) - 1
                );

            }

        }


        if (action === 'remove') {

            Tienda.removeFromCart(item.id);

        }

    });


    /* ---------- ESCUCHAR CAMBIOS DEL CARRITO ---------- */

    window.addEventListener('cart-updated', render);

    window.addEventListener('storage', event => {
        if (event.key === CART_KEY) render();
    });


    /* ---------- PROTEGER CHECKOUT ---------- */

    if (checkoutButton) {

        checkoutButton.addEventListener('click', event => {

            if (Tienda.getCart().length === 0) {

                event.preventDefault();

                render();

            }

        });

    }


    /* Primera carga */

    render();

}


/* =====================================================
   6. PESTAÑAS DE RUTINA DE SKINCARE
===================================================== */

function initRoutineTabs() {

    const routinePages = document.querySelectorAll('.routine-page');

    if (!routinePages.length) return;


    routinePages.forEach(page => {

        const tabs = Array.from(
            page.querySelectorAll('[data-routine-tab]')
        );

        const panels = Array.from(
            page.querySelectorAll('[data-routine-panel]')
        );

        if (!tabs.length || !panels.length) return;


        /* ---------- ACTIVAR PESTAÑA ---------- */

        function activateTab(tab, moveFocus = false) {

            const selectedRoutine = tab.dataset.routineTab;

            tabs.forEach(currentTab => {

                const isActive = currentTab === tab;

                currentTab.classList.toggle('is-active', isActive);

                currentTab.setAttribute(
                    'aria-selected',
                    String(isActive)
                );

                currentTab.tabIndex = isActive ? 0 : -1;

            });


            panels.forEach(panel => {

                const isActive =
                    panel.dataset.routinePanel === selectedRoutine;

                panel.hidden = !isActive;

                panel.classList.toggle('is-active', isActive);

            });


            if (moveFocus) {
                tab.focus();
            }

        }


        /* ---------- CLIC ---------- */

        tabs.forEach(tab => {

            tab.addEventListener('click', () => {
                activateTab(tab);
            });

        });


        /* ---------- NAVEGACIÓN CON TECLADO ---------- */

        tabs.forEach((tab, index) => {

            tab.addEventListener('keydown', event => {

                let nextIndex = index;

                switch (event.key) {

                    case 'ArrowRight':
                        nextIndex = (index + 1) % tabs.length;
                        break;

                    case 'ArrowLeft':
                        nextIndex = (index - 1 + tabs.length) % tabs.length;
                        break;

                    case 'Home':
                        nextIndex = 0;
                        break;

                    case 'End':
                        nextIndex = tabs.length - 1;
                        break;

                    default:
                        return;

                }

                event.preventDefault();

                activateTab(tabs[nextIndex], true);

            });

        });


        /* ---------- ESTADO INICIAL ---------- */

        const initialTab =
            tabs.find(tab => tab.getAttribute('aria-selected') === 'true') ||
            tabs.find(tab => tab.classList.contains('is-active')) ||
            tabs[0];

        activateTab(initialTab);

    });

}


/* =====================================================
   7. INICIALIZACIÓN GENERAL
===================================================== */

document.addEventListener('DOMContentLoaded', () => {

    initCartCounter();

    initCartPage();

    initRoutineTabs();

    initCatalogPage();

});


/* =====================================================
   8. PÁGINA CATÁLOGO (catalogo.html)
   Filtros, orden, paginación, favoritos, vista rápida y carrito.
   Solo se activa si la página tiene #cat-grid.
===================================================== */

function initCatalogPage() {

    const grid = document.getElementById('cat-grid');

    if (!grid) return;


    /* ---------- AJUSTES ---------- */

    const POR_PAGINA = 12;

    const ORDENES = ['relevancia', 'nuevos', 'precio-asc', 'precio-desc', 'nombre-asc'];

    const RANGOS = [
        { v: 'all', t: 'Todos los precios' },
        { v: '0-49.99', t: 'Menos de S/ 50' },
        { v: '50-99.99', t: 'S/ 50 a S/ 100' },
        { v: '100-99999', t: 'Más de S/ 100' }
    ];

    const SIN_FOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#fdf7f9"/><circle cx="200" cy="190" r="46" fill="#fbd3e1"/><text x="200" y="285" font-family="sans-serif" font-size="18" fill="#b9a6b0" text-anchor="middle">Sin imagen</text></svg>'
    );

    /* NUEVO — Palabras clave de cada subcategoría del menú.
       Se buscan en nombre, descripción, categoría y etiquetas del producto.
       Ajústalas a cómo nombras tus productos. */
    const KW = {
        'limpiadores': ['limpiador', 'cleanser', 'espuma', 'cleansing'],
        'tonicos': ['tonico', 'toner'],
        'exfoliantes': ['exfoliante', 'peeling', 'aha', 'bha', 'gommage'],
        'esencias': ['esencia', 'essence'],
        'serums': ['serum', 'ampolla', 'ampoule'],
        'hidratantes': ['hidratante', 'moisturizer', 'gel crema'],
        'cremas-faciales': ['crema facial', 'crema'],
        'aceites-faciales': ['aceite facial', 'face oil'],
        'protectores-solares': ['protector solar', 'spf', 'sunscreen', 'bloqueador'],
        'protectores-con-color': ['tone up', 'con color', 'tinted'],
        'protectores-en-barra': ['stick', 'barra'],
        'proteccion-solar-corporal': ['solar corporal', 'body sun'],
        'after-sun': ['after sun', 'aftersun'],
        'contorno-de-ojos': ['ojos', 'eye', 'contorno'],
        'parches-ojos': ['parche', 'eye patch'],
        'serums-ojos': ['serum ojos', 'eye serum'],
        'cremas-ojos': ['crema ojos', 'eye cream'],
        'balsamos-labiales': ['balsamo', 'lip balm', 'labios'],
        'mascarillas-labiales': ['mascarilla labial', 'lip mask'],
        'exfoliantes-labiales': ['exfoliante labial', 'lip scrub'],
        'tratamientos-labios': ['labios', 'lip'],
        'mascarillas-tela': ['mascarilla', 'sheet mask', 'mask'],
        'mascarillas-arcilla': ['arcilla', 'clay'],
        'mascarillas-nocturnas': ['nocturna', 'overnight', 'sleeping'],
        'sleeping-packs': ['sleeping'],
        'acne': ['acne', 'imperfecciones', 'salicilico', 'tea tree'],
        'manchas': ['manchas', 'vitamina c', 'niacinamida', 'glow'],
        'poros': ['poros', 'pore'],
        'antiedad': ['antiedad', 'anti edad', 'retinol', 'arrugas', 'colageno'],
        'barrera-cutanea': ['barrera', 'ceramida', 'cica', 'centella'],
        'piel-sensible': ['sensible', 'calmante', 'rojeces', 'cica'],
        'cremas-corporales': ['crema corporal', 'body lotion', 'body cream'],
        'exfoliantes-corporales': ['exfoliante corporal', 'body scrub'],
        'jabones': ['jabon', 'body wash'],
        'tratamientos-corporales': ['corporal', 'body'],
        'packs': ['pack', 'set', 'kit']
    };


    /* ---------- UTILIDADES ---------- */

    const $ = (selector, root = document) => root.querySelector(selector);

    const money = n => Tienda.formatPrice(n);

    const norm = s => String(s ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const slug = s => norm(s)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

    const foto = p => /^(data:image|https?:)/.test(p.image)
        ? tiendaEscapeHTML(p.image)
        : SIN_FOTO;


    /* ---------- ESTADO ---------- */

    let todos = [];
    let filtrados = [];
    let eventosListos = false;

    const mapa = new Map();

    const estado = {
        q: '',
        cat: '',
        sub: '',
        marcas: [],
        precio: 'all',
        piel: '',
        orden: 'relevancia',
        stock: false,
        ofertas: false,
        favs: false,
        pagina: 1
    };

    const el = {
        grid,
        count: $('#cat-count'),
        sort: $('#cat-sort'),
        pag: $('#cat-pagination'),
        active: $('#cat-active'),
        title: $('#cat-title'),
        lead: $('#cat-lead'),
        pills: $('#cat-pills'),
        filters: $('#cat-filters'),
        overlay: $('#cat-overlay'),
        fCat: $('#f-cat'),
        fBrand: $('#f-brand'),
        fPrice: $('#f-price'),
        fSkin: $('#f-skin'),
        fExtra: $('#f-extra'),
        quick: $('#cat-quick'),
        toolbar: $('#cat-toolbar')
    };


    /* ---------- CATEGORÍAS Y SUBCATEGORÍAS DEL MENÚ (NUEVO) ---------- */

    const grupos = () => (window.SkinBriHeader && window.SkinBriHeader.categorias) || [];

    function coincideSub(p, s) {

        if (s === 'nuevos') return !!p.isNew;
        if (s === 'ofertas') return !!p.sale;
        if (['mas-vendidos', 'todas-las-marcas', 'marcas-coreanas'].includes(s)) return true;

        /* Si el producto guarda su subcategoría en Firebase, coincide exacto */
        if (p.subcategory && slug(p.subcategory) === s) return true;

        const t = norm(`${p.name} ${p.category} ${p.description} ${p.tags} ${p.concern}`);

        return (KW[s] || [s.replace(/-/g, ' ')]).some(k => t.includes(norm(k)));
    }

    /* Si la categoría existe en Firebase se compara exacto;
       si es del menú (Rostro, Ojos…), se busca por palabras clave. */
    function pasaCategoria(p) {

        const { cat, sub } = estado;

        if (!cat && !sub) return true;

        const real = !!cat && todos.some(x => slug(x.category) === slug(cat));

        if (real && slug(p.category) !== slug(cat)) return false;

        if (cat === 'marcas') return true;

        const grupo = grupos().find(c => c.id === cat);

        const subs = sub
            ? [sub]
            : (!real && grupo && cat !== 'ofertas-novedades' ? grupo.subcategorias.map(s => s[1]) : []);

        if (!subs.length) return real || !cat;

        return subs.some(s => coincideSub(p, s));
    }

    const nombreCategoria = () => {

        if (!estado.cat) return '';

        const real = todos.find(p => slug(p.category) === slug(estado.cat));

        if (real) return real.category;

        const g = grupos().find(c => c.id === estado.cat);

        return g ? g.nombre : estado.cat;
    };

    const nombreSub = () => {

        if (!estado.sub) return '';

        const g = grupos().find(c => c.id === estado.cat);
        const lista = g ? g.subcategorias : grupos().flatMap(c => c.subcategorias);
        const s = lista.find(x => x[1] === estado.sub);

        return s ? s[0] : estado.sub;
    };


    /* ---------- URL ---------- */

    function leerURL() {

        const p = new URLSearchParams(location.search);

        estado.q = (p.get('q') || '').trim();
        estado.cat = p.get('categoria') || '';
        estado.sub = p.get('subcategoria') || '';
        estado.marcas = (p.get('marca') || '').split(',').map(s => s.trim()).filter(Boolean);
        estado.precio = RANGOS.some(r => r.v === p.get('precio')) ? p.get('precio') : 'all';
        estado.piel = Tienda.SKIN[p.get('piel')] ? p.get('piel') : '';
        estado.orden = ORDENES.includes(p.get('orden')) ? p.get('orden') : 'relevancia';
        estado.stock = p.get('stock') === '1';
        estado.ofertas = p.get('ofertas') === '1';
        estado.favs = p.get('favoritos') === '1';
        estado.pagina = Math.max(1, parseInt(p.get('pagina'), 10) || 1);

        el.sort.value = estado.orden;
    }

    function escribirURL() {

        const p = new URLSearchParams();

        if (estado.q) p.set('q', estado.q);
        if (estado.cat) p.set('categoria', estado.cat);
        if (estado.sub) p.set('subcategoria', estado.sub);
        if (estado.marcas.length) p.set('marca', estado.marcas.join(','));
        if (estado.precio !== 'all') p.set('precio', estado.precio);
        if (estado.piel) p.set('piel', estado.piel);
        if (estado.orden !== 'relevancia') p.set('orden', estado.orden);
        if (estado.stock) p.set('stock', '1');
        if (estado.ofertas) p.set('ofertas', '1');
        if (estado.favs) p.set('favoritos', '1');
        if (estado.pagina > 1) p.set('pagina', String(estado.pagina));

        const qs = p.toString();

        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }


    /* ---------- FILTRAR Y ORDENAR ---------- */

    function aplicar(reiniciarPagina = true) {

        const palabras = norm(estado.q).split(/\s+/).filter(Boolean);

        const favs = Tienda.getFavs();

        const [pMin, pMax] = estado.precio === 'all'
            ? [0, Infinity]
            : estado.precio.split('-').map(Number);

        filtrados = todos.filter(p => {

            if (palabras.length) {
                const texto = norm(`${p.name} ${p.brand} ${p.category} ${p.description}`);
                if (!palabras.every(w => texto.includes(w))) return false;
            }

            if (!pasaCategoria(p)) return false;

            if (estado.marcas.length && !estado.marcas.some(m => slug(m) === slug(p.brand))) return false;

            if (p.price < pMin || p.price > pMax) return false;

            if (estado.piel && !Tienda.matchesSkin(p, estado.piel)) return false;

            if (estado.stock && p.stock <= 0) return false;

            if (estado.ofertas && !p.sale) return false;

            if (estado.favs && !favs.includes(p.id)) return false;

            return true;
        });

        const idNum = p => Number(p.id) || 0;

        const comparar = {
            'precio-asc': (a, b) => a.price - b.price,
            'precio-desc': (a, b) => b.price - a.price,
            'nombre-asc': (a, b) => a.name.localeCompare(b.name, 'es'),
            nuevos: (a, b) => (b.date - a.date) || (idNum(b) - idNum(a))
        }[estado.orden];

        if (comparar) filtrados.sort(comparar);

        if (reiniciarPagina) estado.pagina = 1;

        const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));

        if (estado.pagina > paginas) estado.pagina = paginas;

        pintar();
    }

    const hayFiltros = () => !!(
        estado.q || estado.cat || estado.sub || estado.marcas.length ||
        estado.precio !== 'all' || estado.piel || estado.stock || estado.ofertas || estado.favs
    );


    /* ---------- PINTAR ---------- */

    function etiquetas(p) {
        const t = [];
        if (p.skin && p.skin.length && !p.skin.some(x => /^todas?$/i.test(x))) t.push('Piel ' + p.skin.join(', ').toLowerCase());
        if (p.concern) t.push(p.concern);
        return t.length ? `<div class="cat-tags">${t.map(x => `<span>${tiendaEscapeHTML(x)}</span>`).join('')}</div>` : '';
    }

    function tarjeta(p, favs) {

        const agotado = p.stock <= 0;
        const esFav = favs.includes(p.id);
        const descuento = p.sale ? Math.round((1 - p.sale / p.regular) * 100) : 0;
        const url = `producto.html?id=${encodeURIComponent(p.id)}`;

        const insignias = [
            agotado ? '<span class="cat-badge out">Agotado</span>' : '',
            !agotado && p.saleType === 'preorder' ? '<span class="cat-badge pre">Preventa</span>' : '',
            !agotado && p.sale ? `<span class="cat-badge sale">-${descuento}%</span>` : '',
            !agotado && p.isNew ? '<span class="cat-badge new">Nuevo</span>' : ''
        ].join('');

        return `
        <article class="cat-card${agotado ? ' is-out' : ''}">
            <div class="cat-media">
                <div class="cat-badges">${insignias}</div>
                <button type="button" class="cat-fav${esFav ? ' is-fav' : ''}" data-fav="${tiendaEscapeHTML(p.id)}" aria-pressed="${esFav}" aria-label="${esFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
                <a href="${url}" tabindex="-1" aria-hidden="true"><img src="${foto(p)}" alt="" width="400" height="400" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>
                <button type="button" class="cat-quick-btn" data-quick="${tiendaEscapeHTML(p.id)}">Vista rápida</button>
            </div>
            <div class="cat-info">
                <span class="cat-brand">${tiendaEscapeHTML(p.brand)}</span>
                <a class="cat-name" href="${url}">${tiendaEscapeHTML(p.name)}</a>
                <p class="cat-meta">${[p.category, p.volume].filter(Boolean).map(tiendaEscapeHTML).join(' · ')}</p>
                ${etiquetas(p)}
                ${p.saleType === 'preorder' && p.preorderEta ? `<p class="cat-eta">Llega en ${tiendaEscapeHTML(p.preorderEta)}</p>` : ''}
                ${!agotado && p.stock <= 3 ? `<p class="cat-stock">¡${p.stock === 1 ? 'Última unidad' : 'Últimas ' + p.stock + ' unidades'}!</p>` : ''}
                <div class="cat-prices">
                    <span class="cat-price">${money(p.price)}</span>
                    ${p.sale ? `<span class="cat-old">${money(p.regular)}</span>` : ''}
                </div>
                <button type="button" class="cat-add" data-add="${tiendaEscapeHTML(p.id)}"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : 'Agregar al carrito'}</button>
            </div>
        </article>`;
    }

    function pintar() {

        const total = filtrados.length;
        const ini = (estado.pagina - 1) * POR_PAGINA;
        const pagina = filtrados.slice(ini, ini + POR_PAGINA);
        const favs = Tienda.getFavs();
        const nombreCat = nombreCategoria();
        const titulo = nombreSub() || nombreCat;

        el.title.textContent = titulo || 'Catálogo';

        document.title = (titulo ? titulo + ' | ' : '') + 'Catálogo | SkinBri Shop';

        el.lead.textContent = estado.q
            ? `Resultados para “${estado.q}”`
            : estado.piel
                ? `Productos para ${Tienda.SKIN[estado.piel].t.toLowerCase()}`
                : estado.sub && nombreCat
                    ? `${nombreCat} · ${nombreSub()}`
                    : 'Skincare coreano seleccionado. Filtra por categoría, marca o precio y arma tu rutina.';

        el.count.innerHTML = total
            ? `Mostrando <strong>${ini + 1}–${Math.min(ini + POR_PAGINA, total)}</strong> de <strong>${total}</strong> ${total === 1 ? 'producto' : 'productos'}`
            : 'Sin resultados';

        el.grid.setAttribute('aria-busy', 'false');

        el.grid.innerHTML = total
            ? pagina.map(p => tarjeta(p, favs)).join('')
            : `<div class="cat-empty">
                   <h2>No encontramos productos</h2>
                   <p>${hayFiltros() ? 'Prueba quitando algún filtro o buscando otra palabra.' : 'Todavía no hay productos disponibles.'}</p>
                   ${hayFiltros() ? '<button type="button" class="cat-btn" data-limpiar>Limpiar filtros</button>' : ''}
               </div>`;

        pintarChips();
        pintarPills();
        pintarPaginas(total);
        sincronizarFiltros();
        datosEstructurados(pagina);

        $('#cat-f-apply').textContent = total
            ? `Ver ${total} ${total === 1 ? 'resultado' : 'resultados'}`
            : 'Sin resultados';

        escribirURL();
    }

    function pintarChips() {

        const chips = [];

        const chip = (texto, clave, valor = '') => chips.push(
            `<span class="cat-chip">${tiendaEscapeHTML(texto)}<button type="button" data-quitar="${clave}" data-v="${tiendaEscapeHTML(valor)}" aria-label="Quitar filtro ${tiendaEscapeHTML(texto)}">&times;</button></span>`
        );

        if (estado.q) chip(`Búsqueda: ${estado.q}`, 'q');
        if (estado.cat) chip(nombreCategoria(), 'cat');
        if (estado.sub) chip(nombreSub(), 'sub');
        estado.marcas.forEach(m => chip(m, 'marca', m));
        if (estado.precio !== 'all') chip(RANGOS.find(r => r.v === estado.precio).t, 'precio');
        if (estado.piel) chip(Tienda.SKIN[estado.piel].t, 'piel');
        if (estado.stock) chip('Solo disponibles', 'stock');
        if (estado.ofertas) chip('Solo ofertas', 'ofertas');
        if (estado.favs) chip('Mis favoritos', 'favs');

        el.active.innerHTML = chips.length
            ? chips.join('') + '<button type="button" class="cat-clear" data-limpiar>Limpiar todo</button>'
            : '';
    }

    function pintarPills() {

        if (!el.pills) return;

        const cats = [...new Set(todos.map(p => p.category).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'es'));

        const pill = (valor, texto, n) => {
            const activa = slug(valor) === slug(estado.cat);
            return `<button type="button" class="cat-pill${activa ? ' is-on' : ''}" data-pill="${tiendaEscapeHTML(valor)}" aria-pressed="${activa}">${tiendaEscapeHTML(texto)}<span>${n}</span></button>`;
        };

        el.pills.innerHTML =
            pill('', 'Todo', todos.length) +
            cats.map(c => pill(c, c, todos.filter(p => p.category === c).length)).join('');
    }

    function pintarPaginas(total) {

        const n = Math.ceil(total / POR_PAGINA);
        const actual = estado.pagina;

        if (n <= 1) {
            el.pag.innerHTML = '';
            return;
        }

        const boton = (texto, pag, extra = '', etiqueta = '') =>
            `<button type="button" class="cat-page${extra}" data-page="${pag}"${etiqueta ? ` aria-label="${etiqueta}"` : ''}${extra.includes('is-on') ? ' aria-current="page"' : ''}${pag < 1 || pag > n ? ' disabled' : ''}>${texto}</button>`;

        let html = boton('&larr;', actual - 1, '', 'Página anterior');

        for (let i = 1; i <= n; i++) {
            if (i === 1 || i === n || Math.abs(i - actual) <= 1) html += boton(i, i, i === actual ? ' is-on' : '');
            else if (i === 2 || i === n - 1) html += '<span class="cat-dots">…</span>';
        }

        el.pag.innerHTML = html + boton('&rarr;', actual + 1, '', 'Página siguiente');
    }

    function datosEstructurados(pagina) {

        let script = $('#cat-ld');

        if (!script) {
            script = document.createElement('script');
            script.type = 'application/ld+json';
            script.id = 'cat-ld';
            document.head.appendChild(script);
        }

        script.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            itemListElement: pagina.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: p.name,
                url: new URL(`producto.html?id=${encodeURIComponent(p.id)}`, location.href).href
            }))
        });
    }


    /* ---------- PANEL DE FILTROS ---------- */

    const contar = fn => todos.filter(fn).length;

    function construirFiltros() {

        const cats = [...new Set(todos.map(p => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
        const marcas = [...new Set(todos.map(p => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

        const li = (tipo, nombre, valor, texto, n) =>
            `<li><label><input type="${tipo}" name="${nombre}" value="${tiendaEscapeHTML(valor)}">${tiendaEscapeHTML(texto)}${n === undefined ? '' : `<span class="cat-n">${n}</span>`}</label></li>`;

        el.fCat.innerHTML =
            li('radio', 'cat', '', 'Todas', todos.length) +
            cats.map(c => li('radio', 'cat', c, c, contar(p => p.category === c))).join('');

        el.fBrand.innerHTML = marcas
            .map(m => li('checkbox', 'marca', m, m, contar(p => p.brand === m)))
            .join('');

        if (el.fSkin) {
            el.fSkin.innerHTML =
                li('radio', 'piel', '', 'Todos los tipos') +
                Object.entries(Tienda.SKIN).map(([k, d]) => li('radio', 'piel', k, d.t, contar(p => Tienda.matchesSkin(p, k)))).join('');
        }

        el.fPrice.innerHTML = RANGOS
            .map(r => li('radio', 'precio', r.v, r.t))
            .join('');

        el.fExtra.innerHTML =
            li('checkbox', 'stock', '1', 'Solo disponibles') +
            li('checkbox', 'ofertas', '1', 'Solo ofertas', contar(p => p.sale)) +
            li('checkbox', 'favs', '1', 'Mis favoritos');
    }

    function sincronizarFiltros() {

        el.filters.querySelectorAll('input').forEach(input => {

            const valor = input.value;

            if (input.name === 'cat') input.checked = slug(valor) === slug(estado.cat);
            else if (input.name === 'marca') input.checked = estado.marcas.some(m => slug(m) === slug(valor));
            else if (input.name === 'precio') input.checked = valor === estado.precio;
            else if (input.name === 'piel') input.checked = valor === estado.piel;
            else input.checked = !!estado[input.name];
        });
    }

    function limpiar() {

        Object.assign(estado, {
            q: '', cat: '', sub: '', marcas: [], precio: 'all', piel: '',
            stock: false, ofertas: false, favs: false
        });

        aplicar();
    }

    function abrirFiltros(abrir) {

        el.filters.classList.toggle('is-open', abrir);
        el.overlay.classList.toggle('is-open', abrir);

        document.body.style.overflow = abrir ? 'hidden' : '';
    }


    /* ---------- VISTA RÁPIDA ---------- */

    function vistaRapida(id) {

        const p = mapa.get(String(id));

        if (!p) return;

        const agotado = p.stock <= 0;

        el.quick.innerHTML = `
            <button type="button" class="cat-q-close" data-cerrar aria-label="Cerrar">&times;</button>
            <div class="cat-q-grid">
                <div class="cat-q-img"><img src="${foto(p)}" alt="${tiendaEscapeHTML(p.name)}" referrerpolicy="no-referrer"></div>
                <div class="cat-q-body">
                    <span class="cat-brand">${tiendaEscapeHTML(p.brand)} · ${tiendaEscapeHTML(p.category)}</span>
                    <h2>${tiendaEscapeHTML(p.name)}</h2>
                    <p class="cat-meta">${[p.model, p.volume].filter(Boolean).map(tiendaEscapeHTML).join(' · ')}</p>
                    ${etiquetas(p)}
                    ${p.saleType === 'preorder' ? `<p class="cat-eta">Preventa${p.preorderEta ? ' · llega en ' + tiendaEscapeHTML(p.preorderEta) : ''}</p>` : ''}
                    <div class="cat-prices">
                        <span class="cat-price">${money(p.price)}</span>
                        ${p.sale ? `<span class="cat-old">${money(p.regular)}</span>` : ''}
                    </div>
                    <p class="cat-q-desc">${tiendaEscapeHTML(p.description) || 'Sin descripción por ahora.'}</p>
                    ${p.ingredients ? `<p class="cat-q-extra"><b>Ingredientes clave:</b> ${tiendaEscapeHTML(p.ingredients)}</p>` : ''}
                    ${p.usage ? `<p class="cat-q-extra"><b>Modo de uso:</b> ${tiendaEscapeHTML(p.usage)}</p>` : ''}
                    ${/^https?:\/\//.test(p.tiktok) ? `<a class="cat-q-link" href="${tiendaEscapeHTML(p.tiktok)}" target="_blank" rel="noopener">Ver reseña en TikTok</a>` : ''}
                    ${!agotado && p.stock <= 3 ? `<p class="cat-stock">¡${p.stock === 1 ? 'Última unidad' : 'Últimas ' + p.stock + ' unidades'}!</p>` : ''}
                    <div class="cat-q-row">
                        <div class="cat-qty">
                            <button type="button" data-menos aria-label="Menos">&minus;</button>
                            <span id="cat-q-n">1</span>
                            <button type="button" data-mas aria-label="Más">+</button>
                        </div>
                        <button type="button" class="cat-add" data-q-add="${tiendaEscapeHTML(p.id)}"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : 'Agregar al carrito'}</button>
                    </div>
                    <a class="cat-q-link" href="producto.html?id=${encodeURIComponent(p.id)}">Ver detalle completo</a>
                </div>
            </div>`;

        el.quick.showModal();
    }


    /* ---------- EVENTOS ---------- */

    function eventos() {

        el.sort.addEventListener('change', () => {
            estado.orden = el.sort.value;
            aplicar();
        });

        el.filters.addEventListener('change', event => {

            const input = event.target;
            const valor = input.value;

            if (input.name === 'cat') { estado.cat = valor; estado.sub = ''; }
            else if (input.name === 'marca') estado.marcas = input.checked
                ? [...estado.marcas, valor]
                : estado.marcas.filter(m => slug(m) !== slug(valor));
            else if (input.name === 'precio') estado.precio = valor;
            else if (input.name === 'piel') estado.piel = valor;
            else estado[input.name] = input.checked;

            aplicar();
        });

        if (el.pills) {
            el.pills.addEventListener('click', event => {
                const boton = event.target.closest('[data-pill]');
                if (!boton) return;
                estado.cat = boton.dataset.pill;
                estado.sub = '';
                aplicar();
            });
        }

        $('#cat-open-filters').addEventListener('click', () => abrirFiltros(true));
        $('#cat-close-filters').addEventListener('click', () => abrirFiltros(false));
        $('#cat-f-apply').addEventListener('click', () => abrirFiltros(false));
        $('#cat-f-clear').addEventListener('click', limpiar);
        el.overlay.addEventListener('click', () => abrirFiltros(false));

        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') abrirFiltros(false);
        });

        el.active.addEventListener('click', event => {

            if (event.target.closest('[data-limpiar]')) return limpiar();

            const boton = event.target.closest('[data-quitar]');

            if (!boton) return;

            const clave = boton.dataset.quitar;

            if (clave === 'marca') estado.marcas = estado.marcas.filter(m => m !== boton.dataset.v);
            else if (clave === 'precio') estado.precio = 'all';
            else if (clave === 'cat') { estado.cat = ''; estado.sub = ''; }
            else if (clave === 'q' || clave === 'sub' || clave === 'piel') estado[clave] = '';
            else estado[clave] = false;

            aplicar();
        });

        el.pag.addEventListener('click', event => {

            const boton = event.target.closest('[data-page]');

            if (!boton || boton.disabled) return;

            estado.pagina = Number(boton.dataset.page);

            pintar();

            el.toolbar.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });

        el.grid.addEventListener('click', event => {

            if (event.target.closest('[data-limpiar]')) return limpiar();

            if (event.target.closest('[data-retry]')) return iniciar();

            const agregar = event.target.closest('[data-add]');

            if (agregar) {

                const producto = mapa.get(agregar.dataset.add);

                if (producto && Tienda.addToCart(producto)) {

                    const texto = agregar.textContent;

                    agregar.textContent = '✓ Agregado';
                    agregar.classList.add('added');

                    setTimeout(() => {
                        agregar.textContent = texto;
                        agregar.classList.remove('added');
                    }, 1400);
                }

                return;
            }

            const rapida = event.target.closest('[data-quick]');

            if (rapida) return vistaRapida(rapida.dataset.quick);

            const fav = event.target.closest('[data-fav]');

            if (fav) {

                const activo = Tienda.toggleFav(fav.dataset.fav);

                fav.classList.toggle('is-fav', activo);
                fav.setAttribute('aria-pressed', String(activo));
                fav.setAttribute('aria-label', activo ? 'Quitar de favoritos' : 'Agregar a favoritos');

                Tienda.toast(activo ? 'Guardado en favoritos' : 'Quitado de favoritos');

                if (estado.favs && !activo) aplicar(false);
            }
        });

        el.quick.addEventListener('click', event => {

            if (event.target === el.quick || event.target.closest('[data-cerrar]')) return el.quick.close();

            const cantidad = $('#cat-q-n');

            if (event.target.closest('[data-mas]')) cantidad.textContent = Number(cantidad.textContent) + 1;

            if (event.target.closest('[data-menos]')) cantidad.textContent = Math.max(1, Number(cantidad.textContent) - 1);

            const agregar = event.target.closest('[data-q-add]');

            if (agregar) {

                const producto = mapa.get(agregar.dataset.qAdd);

                if (producto && Tienda.addToCart(producto, Number(cantidad.textContent))) el.quick.close();
            }
        });

        window.addEventListener('sb:fav', () => {
            if (estado.favs) aplicar(false);
        });
    }


    /* ---------- ARRANQUE ---------- */

    function esqueleto() {

        el.grid.setAttribute('aria-busy', 'true');

        el.grid.innerHTML = '<div class="cat-skel"><i class="img"></i><div class="box"><i class="line" style="width:40%"></i><i class="line"></i><i class="line" style="width:70%"></i></div></div>'.repeat(8);
    }

    function falla(titulo, texto) {

        el.grid.setAttribute('aria-busy', 'false');

        el.count.textContent = '—';

        el.grid.innerHTML = `<div class="cat-empty"><h2>${titulo}</h2><p>${texto}</p><button type="button" class="cat-btn" data-retry>Reintentar</button></div>`;
    }

    async function iniciar() {

        leerURL();

        esqueleto();

        todos = await Tienda.getCatalog();

        if (!todos.length) {
            return falla('No pudimos cargar los productos', 'Revisa tu conexión e inténtalo de nuevo.');
        }

        mapa.clear();

        todos.forEach(p => mapa.set(p.id, p));

        const real = todos.find(p => estado.cat && slug(p.category) === slug(estado.cat));

        if (real) estado.cat = real.category;

        construirFiltros();

        if (!eventosListos) {
            eventos();
            eventosListos = true;
        }

        aplicar(false);
    }

    iniciar();
}


/* =====================================================
   9. CHECKOUT — PEDIDOS POR WHATSAPP
===================================================== */

(() => {

    const WHATSAPP = '51942571921';


    /* ---------- OBTENER CARRITO ---------- */

    function getCheckoutCart() {

        try {

            if (
                window.Tienda &&
                typeof window.Tienda.getCart === 'function'
            ) {

                return window.Tienda.getCart();

            }

            const cart = JSON.parse(
                localStorage.getItem(CART_KEY)
            );

            return Array.isArray(cart) ? cart : [];

        } catch (error) {

            console.error('Error leyendo el carrito:', error);

            return [];

        }

    }


    /* ---------- FORMATO DE PRECIO ---------- */

    function checkoutPrice(value) {

        return Tienda.formatPrice(value);

    }


    /* ---------- DATOS DEL PRODUCTO ---------- */

    function checkoutProductName(product) {

        return product.name ||
            product.title ||
            product.nombre ||
            'Producto';

    }


    function checkoutProductPrice(product) {

        return Number(
            product.price ?? product.precio ?? 0
        );

    }


    function checkoutProductQuantity(product) {

        return Math.max(
            1,
            Number(product.qty ?? product.quantity ?? 1)
        );

    }


    /* ---------- INICIALIZAR CHECKOUT ---------- */

    function initCheckout() {

        const form = document.getElementById('checkout-form');

        if (!form) return;


        const itemsContainer = document.getElementById('checkout-items');

        const subtotalElement = document.getElementById('checkout-subtotal');

        const totalElement = document.getElementById('checkout-total');

        const submitButton = document.getElementById('checkout-submit');

        const deliveryMethod = document.getElementById('delivery-method');

        const addressWrap = document.getElementById('delivery-address-wrap');

        const addressInput = document.getElementById('customer-address');


        if (
            !itemsContainer ||
            !subtotalElement ||
            !totalElement ||
            !submitButton ||
            !deliveryMethod ||
            !addressWrap ||
            !addressInput
        ) {

            console.error(
                'Checkout: faltan elementos necesarios en el HTML.'
            );

            return;

        }


        let currentCart = [];


        /* ---------- RESUMEN DEL PEDIDO ---------- */

        function renderCheckout() {

            currentCart = getCheckoutCart();

            if (!currentCart.length) {

                itemsContainer.innerHTML = `
                    <div class="checkout-empty">
                        <p>Tu carrito está vacío.</p>
                        <a href="catalogo.html">Explorar productos →</a>
                    </div>
                `;

                subtotalElement.textContent = checkoutPrice(0);

                totalElement.textContent = checkoutPrice(0);

                submitButton.disabled = true;

                return;

            }


            submitButton.disabled = false;

            let subtotal = 0;


            itemsContainer.innerHTML = currentCart.map(product => {

                const name = checkoutProductName(product);

                const price = checkoutProductPrice(product);

                const quantity = checkoutProductQuantity(product);

                const amount = price * quantity;

                subtotal += amount;


                return `
                    <div class="checkout-item">

                        <div class="checkout-item-info">

                            <strong>
                                ${tiendaEscapeHTML(name)}
                            </strong>

                            <span>
                                ${quantity} × ${checkoutPrice(price)}
                            </span>

                        </div>

                        <strong class="checkout-item-price">
                            ${checkoutPrice(amount)}
                        </strong>

                    </div>
                `;

            }).join('');


            subtotalElement.textContent = checkoutPrice(subtotal);

            totalElement.textContent = checkoutPrice(subtotal);

        }


        /* ---------- MÉTODO DE ENTREGA ---------- */

        function updateDeliveryFields() {

            const method = deliveryMethod.value;

            const requiresAddress =
                method === 'Delivery a domicilio' ||
                method === 'Envío a provincia';

            addressWrap.hidden = !requiresAddress;

            addressInput.required = requiresAddress;

            if (!requiresAddress) {
                addressInput.value = '';
            }

        }


        deliveryMethod.addEventListener(
            'change',
            updateDeliveryFields
        );


        updateDeliveryFields();


        /* ---------- GENERAR MENSAJE DE WHATSAPP ---------- */

        function buildWhatsAppMessage(data) {

            let subtotal = 0;

            const message = [

                '¡Hola! Quiero realizar un pedido.',

                '',

                '*DATOS DEL CLIENTE*',

                `Nombre: ${data.name}`,

                `Teléfono: ${data.phone}`

            ];


            if (data.email) {
                message.push(`Correo: ${data.email}`);
            }


            message.push(

                '',

                '*DATOS DE ENTREGA*',

                `Método: ${data.delivery}`

            );


            if (data.address) {
                message.push(`Dirección: ${data.address}`);
            }


            if (data.reference) {
                message.push(`Referencia: ${data.reference}`);
            }


            message.push(

                '',

                '*PRODUCTOS DEL PEDIDO*'

            );


            currentCart.forEach(product => {

                const name = checkoutProductName(product);

                const price = checkoutProductPrice(product);

                const quantity = checkoutProductQuantity(product);

                const amount = price * quantity;

                subtotal += amount;


                message.push(

                    '',

                    `• ${name}`,

                    `  Cantidad: ${quantity}`,

                    `  Precio unitario: ${checkoutPrice(price)}`,

                    `  Importe: ${checkoutPrice(amount)}`

                );

            });


            message.push(

                '',

                `*SUBTOTAL: ${checkoutPrice(subtotal)}*`,

                'Envío: Por coordinar'

            );


            if (data.notes) {

                message.push(

                    '',

                    '*NOTAS DEL PEDIDO*',

                    data.notes

                );

            }


            message.push(

                '',

                'Quedo atento/a a la confirmación de mi pedido.'

            );


            return message.join('\n');

        }


        /* ---------- ENVIAR PEDIDO ---------- */

        form.addEventListener('submit', event => {

            event.preventDefault();


            currentCart = getCheckoutCart();


            if (!currentCart.length) {

                alert(
                    'Tu carrito está vacío. Agrega productos antes de continuar.'
                );

                renderCheckout();

                return;

            }


            if (!form.reportValidity()) return;


            const formData = new FormData(form);


            const data = {

                name: String(
                    formData.get('name') || ''
                ).trim(),

                phone: String(
                    formData.get('phone') || ''
                ).trim(),

                email: String(
                    formData.get('email') || ''
                ).trim(),

                delivery: String(
                    formData.get('delivery') || ''
                ),

                address: String(
                    formData.get('address') || ''
                ).trim(),

                reference: String(
                    formData.get('reference') || ''
                ).trim(),

                notes: String(
                    formData.get('notes') || ''
                ).trim()

            };


            if (
                !data.name ||
                !data.phone ||
                !data.delivery
            ) {

                alert('Completa los datos obligatorios.');

                return;

            }


            const message = buildWhatsAppMessage(data);


            const whatsappURL =
                'https://wa.me/' +
                WHATSAPP +
                '?text=' +
                encodeURIComponent(message);


            window.open(
                whatsappURL,
                '_blank',
                'noopener,noreferrer'
            );

        });


        /* ---------- ACTUALIZAR CARRITO ---------- */

        window.addEventListener(
            'cart-updated',
            renderCheckout
        );


        window.addEventListener('storage', event => {

            if (event.key === CART_KEY) {
                renderCheckout();
            }

        });


        renderCheckout();

    }


    /* ---------- INICIO SEGURO ---------- */

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            initCheckout,
            { once: true }
        );

    } else {

        initCheckout();

    }

})();