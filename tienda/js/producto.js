/* =====================================================
   SKINBRI SHOP — PÁGINA DE PRODUCTO
   Archivo: js/producto.js  (usa js/tienda.js)
   Lee ?id= de la URL y dibuja la ficha completa.
===================================================== */

(() => {
    'use strict';

    const WHATSAPP = '51942571921';

    const SIN_FOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fdf7f9"/><circle cx="300" cy="280" r="60" fill="#fbd3e1"/><text x="300" y="400" font-family="sans-serif" font-size="22" fill="#b9a6b0" text-anchor="middle">Sin imagen</text></svg>'
    );

    const esc = tiendaEscapeHTML;
    const money = n => Tienda.formatPrice(n);
    const $ = (s, r = document) => r.querySelector(s);

    const slug = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const foto = p => /^(data:image|https?:)/.test(p.image) ? esc(p.image) : SIN_FOTO;

    const root = $('#pd-root');
    let producto = null;
    let cantidad = 1;


    /* ---------- PIEZAS ---------- */

    const insignias = (p, agotado, descuento) => [
        agotado ? '<span class="pd-badge out">Agotado</span>' : '',
        !agotado && p.saleType === 'preorder' ? '<span class="pd-badge pre">Preventa</span>' : '',
        !agotado && p.sale ? `<span class="pd-badge sale">-${descuento}%</span>` : '',
        !agotado && p.isNew ? '<span class="pd-badge new">Nuevo</span>' : ''
    ].join('');

    const estadoStock = p => {
        if (p.stock <= 0) return '<p class="pd-status out">Agotado por ahora</p>';
        if (p.saleType === 'preorder') return `<p class="pd-status ok">Preventa · ${p.stock} ${p.stock === 1 ? 'cupo disponible' : 'cupos disponibles'}</p>`;
        if (p.stock <= 3) return `<p class="pd-status low">${p.stock === 1 ? '¡Última unidad!' : '¡Últimas ' + p.stock + ' unidades!'}</p>`;
        return '<p class="pd-status ok">Disponible</p>';
    };

    /* Texto con saltos de línea -> párrafos */
    const parrafos = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');

    /* "1. Haz esto. 2. Haz aquello." -> lista numerada */
    const pasos = t => {
        const partes = String(t || '').split(/(?:^|\s)\d+\s*[.)]\s+/).map(x => x.trim()).filter(Boolean);
        return partes.length >= 2
            ? `<ol class="pd-steps">${partes.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`
            : parrafos(t);
    };

    /* Resumen corto: la descripción completa si es breve, o sus primeras frases */
    const resumen = d => {
        const t = String(d || '').replace(/\s+/g, ' ').trim();
        if (t.length <= 300) return { corto: t, largo: false };
        const frases = t.match(/[^.!?]+[.!?]+/g) || [t];
        let out = '';
        for (const fr of frases) { if ((out + fr).length > 260) break; out += fr; }
        return { corto: (out || t.slice(0, 260)).trim(), largo: true };
    };

    const datosClave = p => {
        const pieles = (p.skin || []).filter(x => !/^todas?$/i.test(x));
        const piel = pieles.length
            ? pieles.map(x => `<a href="catalogo.html?piel=${encodeURIComponent(slug(x))}">${esc(x)}</a>`).join(', ')
            : ((p.skin || []).length ? 'Todo tipo de piel' : '');
        const lista = [
            ['Contenido', esc(p.volume)],
            ['Tipo de piel', piel],
            ['Se enfoca en', esc(p.concern)],
            ['Categoría', p.category ? `<a href="catalogo.html?categoria=${encodeURIComponent(slug(p.category))}">${esc(p.category)}</a>` : '']
        ].filter(([, v]) => v);
        return lista.length
            ? `<dl class="pd-facts">${lista.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`
            : '';
    };

    const detalles = (p, r) => {
        const tarjetas = [];

        if (r.largo) {
            tarjetas.push(`<article class="pd-card pd-wide" id="pd-sobre"><h2>Sobre este producto</h2><div class="pd-text">${parrafos(p.description)}</div></article>`);
        }

        if (p.usage) tarjetas.push(`<article class="pd-card"><h2>Cómo usarlo</h2><div class="pd-text">${pasos(p.usage)}</div></article>`);

        if (p.ingredients) {
            const chips = p.ingredients.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean)
                .map(x => `<li>${esc(x)}</li>`).join('');
            tarjetas.push(`<article class="pd-card"><h2>Ingredientes clave</h2><ul class="pd-chips">${chips}</ul></article>`);
        }

        if (/^https?:\/\//.test(p.tiktok)) {
            tarjetas.push(`<article class="pd-card pd-wide pd-video"><div><h2>Mira la reseña</h2><p>Mira cómo se usa este producto en video.</p></div><a class="pd-btn" href="${esc(p.tiktok)}" target="_blank" rel="noopener">Ver en TikTok</a></article>`);
        }

        return tarjetas.length ? `<section class="pd-detail" aria-label="Detalles del producto">${tarjetas.join('')}</section>` : '';
    };

    const icono = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;


    /* ---------- FICHA ---------- */

    function pintar(p) {

        const r = resumen(p.description);
        const agotado = p.stock <= 0;
        const descuento = p.sale ? Math.round((1 - p.sale / p.regular) * 100) : 0;
        const esFav = Tienda.getFavs().includes(p.id);
        const sub = [p.model, p.volume].filter(Boolean).join(' · ');
        const eta = p.saleType === 'preorder'
            ? `<p class="pd-eta"><strong>Producto en preventa${p.preorderEta ? ' · llega en ' + esc(p.preorderEta) : ''}.</strong>${p.preorderNote ? ' ' + esc(p.preorderNote) : ''}</p>`
            : '';
        const mensaje = encodeURIComponent(`Hola, quiero consultar por: ${p.name}\n${location.href}`);

        root.innerHTML = `
            <div class="pd-grid">
                <div class="pd-gallery">
                    <div class="pd-photo" id="pd-photo" title="Clic para acercar">
                        <div class="pd-badges">${insignias(p, agotado, descuento)}</div>
                        <img src="${foto(p)}" alt="${esc(p.name)}" referrerpolicy="no-referrer" id="pd-img">
                    </div>
                </div>

                <div class="pd-info">
                    ${p.brand ? `<a class="pd-brand" href="catalogo.html?marca=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a>` : ''}
                    <h1 class="pd-title">${esc(p.name)}</h1>
                    <p class="pd-sub">${esc(sub)}</p>
                    <div class="pd-prices">
                        <span class="pd-price">${money(p.price)}</span>
                        ${p.sale ? `<span class="pd-old">${money(p.regular)}</span><span class="pd-save">Ahorras ${money(p.regular - p.sale)}</span>` : ''}
                    </div>

                    ${r.corto ? `<p class="pd-short">${esc(r.corto)}${r.largo ? ` <a href="#pd-sobre" class="pd-more">Leer más</a>` : ''}</p>` : ''}

                    ${datosClave(p)}

                    ${estadoStock(p)}
                    ${eta}

                    <div class="pd-buy">
                        <div class="pd-qty" aria-label="Cantidad">
                            <button type="button" id="pd-menos" aria-label="Menos"${agotado ? ' disabled' : ''}>&minus;</button>
                            <span id="pd-n" aria-live="polite">1</span>
                            <button type="button" id="pd-mas" aria-label="Más"${agotado ? ' disabled' : ''}>+</button>
                        </div>
                        <button type="button" class="pd-add" id="pd-add"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : (p.saleType === 'preorder' ? 'Reservar en preventa' : 'Agregar al carrito')}</button>
                        <button type="button" class="pd-fav${esFav ? ' is-fav' : ''}" id="pd-fav" aria-pressed="${esFav}" aria-label="${esFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
                            ${icono('<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>').replace('<svg', '<svg width="22" height="22"')}
                        </button>
                    </div>

                    <a class="pd-wa" href="https://wa.me/${WHATSAPP}?text=${mensaje}" target="_blank" rel="noopener">Consultar por WhatsApp</a>

                    <ul class="pd-perks">
                        <li>${icono('<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01"/>')}Envíos a otras ciudades, coordinamos contigo la entrega.</li>
                        <li>${icono('<path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>')}Cerramos tu pedido por WhatsApp.</li>
                    </ul>
                </div>
            </div>
            ${detalles(p, r)}`;

        document.title = `${p.name} | SkinBri Shop`;

        const meta = $('meta[name="description"]');
        if (meta) meta.content = (p.description || `${p.name} en SkinBri Shop`).slice(0, 155);

        datosEstructurados(p);
        eventos();
        barraFija(p, agotado);
    }

    /* Barra de compra que aparece al bajar, para no volver arriba */

    function barraFija(p, agotado) {

        let barra = $('#pd-sticky');

        if (barra) barra.remove();

        barra = document.createElement('div');
        barra.id = 'pd-sticky';
        barra.className = 'pd-sticky';
        barra.innerHTML = `
            <img src="${foto(p)}" alt="" referrerpolicy="no-referrer">
            <div class="pd-sticky-info"><strong>${esc(p.name)}</strong><span>${money(p.price)}${p.sale ? `<s>${money(p.regular)}</s>` : ''}</span></div>
            <button type="button" id="pd-sticky-add"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : 'Agregar'}</button>`;

        document.body.appendChild(barra);

        $('#pd-sticky-add').addEventListener('click', () => $('#pd-add').click());

        const zona = $('.pd-buy');

        if (!zona || !('IntersectionObserver' in window)) return;

        new IntersectionObserver(([e]) => {
            barra.classList.toggle('is-on', !e.isIntersecting && e.boundingClientRect.top < 0);
        }).observe(zona);
    }

    function datosEstructurados(p) {

        let s = $('#pd-ld');

        if (!s) {
            s = document.createElement('script');
            s.type = 'application/ld+json';
            s.id = 'pd-ld';
            document.head.appendChild(s);
        }

        s.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: p.description || undefined,
            brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
            category: p.category,
            image: /^https?:/.test(p.image) ? p.image : undefined,
            offers: {
                '@type': 'Offer',
                priceCurrency: 'PEN',
                price: Number(p.price).toFixed(2),
                availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                url: location.href
            }
        });
    }


    /* ---------- EVENTOS ---------- */

    function eventos() {

        const n = $('#pd-n');

        $('#pd-photo').addEventListener('click', e => e.currentTarget.classList.toggle('is-zoom'));

        $('#pd-mas').addEventListener('click', () => {
            if (cantidad >= producto.stock) return Tienda.toast(`Solo hay ${producto.stock} disponibles`, { tipo: 'error' });
            cantidad++;
            n.textContent = cantidad;
        });

        $('#pd-menos').addEventListener('click', () => {
            cantidad = Math.max(1, cantidad - 1);
            n.textContent = cantidad;
        });

        $('#pd-add').addEventListener('click', e => {

            if (!Tienda.addToCart(producto, cantidad)) return;

            const boton = e.currentTarget;
            const texto = boton.textContent;

            boton.textContent = '✓ Agregado';
            boton.classList.add('added');

            setTimeout(() => {
                boton.textContent = texto;
                boton.classList.remove('added');
            }, 1500);
        });

        $('#pd-fav').addEventListener('click', e => {

            const activo = Tienda.toggleFav(producto.id);
            const b = e.currentTarget;

            b.classList.toggle('is-fav', activo);
            b.setAttribute('aria-pressed', String(activo));
            b.setAttribute('aria-label', activo ? 'Quitar de favoritos' : 'Agregar a favoritos');

            Tienda.toast(activo ? 'Guardado en favoritos' : 'Quitado de favoritos');
        });
    }


    /* ---------- RELACIONADOS ---------- */

    function relacionados(todos, p) {

        const otros = todos.filter(x => x.id !== p.id && x.stock > 0);

        const misma = otros.filter(x => slug(x.category) === slug(p.category));
        const marca = otros.filter(x => p.brand && x.brand === p.brand && !misma.includes(x));
        const resto = otros.filter(x => !misma.includes(x) && !marca.includes(x));

        const lista = [...misma, ...marca, ...resto].slice(0, 4);

        if (!lista.length) return;

        $('#pd-rel-grid').innerHTML = lista.map(x => `
            <a class="pd-rel" href="producto.html?id=${encodeURIComponent(x.id)}">
                <div class="pd-rel-img"><img src="${foto(x)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>
                <div class="pd-rel-body">
                    <small>${esc(x.brand || x.category)}</small>
                    <strong>${esc(x.name)}</strong>
                    <span>${money(x.price)}</span>${x.sale ? `<s>${money(x.regular)}</s>` : ''}
                </div>
            </a>`).join('');

        $('#pd-related').hidden = false;
    }


    /* ---------- ARRANQUE ---------- */

    function noEncontrado(titulo, texto) {

        root.innerHTML = `
            <div class="pd-empty">
                <h1>${titulo}</h1>
                <p>${texto}</p>
                <a class="pd-btn" href="catalogo.html">Ver el catálogo</a>
            </div>`;

        document.title = 'Producto no encontrado | SkinBri Shop';
    }

    async function iniciar() {

        const id = new URLSearchParams(location.search).get('id');

        if (!id) return noEncontrado('Elige un producto', 'Entra desde el catálogo para ver su ficha.');

        const todos = await Tienda.getCatalog();

        if (!todos.length) return noEncontrado('No pudimos cargar el producto', 'Revisa tu conexión y vuelve a intentarlo.');

        producto = todos.find(p => String(p.id) === String(id));

        if (!producto) return noEncontrado('Producto no encontrado', 'Puede que ya no esté disponible.');

        pintar(producto);
        relacionados(todos, producto);
    }

    iniciar();

})();