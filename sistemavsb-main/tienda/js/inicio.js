/* =====================================================
   SKINBRI SHOP — INICIO (index.html)
   Archivo: js/inicio.js
   Usa: Tienda (js/tienda.js) para productos, carrito y favoritos.
===================================================== */

(() => {
    'use strict';

    document.documentElement.classList.add('js');


    /* =====================================================
       1. CONTENIDO EDITABLE
    ===================================================== */

    const WHATSAPP = '51942571921';

    const BUSQUEDAS = ['niacinamida', 'protector solar', 'centella', 'limpiador', 'hidratante'];

    const INGREDIENTES = ['niacinamida', 'retinol', 'ácido hialurónico', 'centella', 'vitamina c', 'ceramidas', 'protector solar', 'mucina de caracol'];

    const PIEL = [
        ['Piel grasa', 'Opciones para una rutina ligera.', 'piel grasa'],
        ['Piel seca', 'Productos para aportar hidratación.', 'piel seca'],
        ['Piel mixta', 'Encuentra un equilibrio para tu rutina.', 'piel mixta'],
        ['Piel sensible', 'Cuidado suave para tu día a día.', 'piel sensible'],
        ['Piel con acné', 'Explora productos para tus necesidades.', 'acne'],
        ['Luminosidad', 'Conoce opciones para una piel luminosa.', 'luminosidad']
    ];

    /* nombre, descripción, palabras para buscar en el catálogo */
    const RUTINA = {
        am: [
            ['Limpiador suave', 'Limpia la piel sin complicar tu rutina.', ['limpiador', 'cleanser', 'espuma', 'gel limpiador']],
            ['Tónico o esencia', 'Prepara la piel para los siguientes pasos.', ['tonico', 'toner', 'esencia', 'essence']],
            ['Sérum', 'Elige según las necesidades de tu piel.', ['serum', 'ampolla', 'ampoule']],
            ['Hidratante', 'Ayuda a mantener la hidratación.', ['hidratante', 'crema', 'moisturizer', 'cream']],
            ['Protector solar', 'Úsalo cada mañana.', ['protector solar', 'sunscreen', 'spf', 'solar']]
        ],
        pm: [
            ['Desmaquillante', 'Retira maquillaje y protector solar.', ['desmaquillante', 'cleansing oil', 'aceite limpiador', 'balm', 'bálsamo']],
            ['Limpiador', 'Completa la limpieza del rostro.', ['limpiador', 'cleanser', 'espuma', 'gel limpiador']],
            ['Tónico o esencia', 'Prepara la piel.', ['tonico', 'toner', 'esencia', 'essence']],
            ['Sérum o tratamiento', 'Incorpora el producto que corresponda a tu rutina.', ['serum', 'ampolla', 'tratamiento', 'retinol']],
            ['Crema hidratante', 'Finaliza con hidratación.', ['crema', 'hidratante', 'moisturizer', 'cream']]
        ]
    };

    const FAQ = [
        ['¿Los productos son originales?', 'Consulta la información de cada producto y los canales de atención de la tienda para conocer su procedencia y detalles.'],
        ['¿Cuándo tengo envío gratis?', 'El envío gratis aplica para compras desde S/ 150, según las condiciones de entrega de la tienda.'],
        ['¿Qué métodos de pago aceptan?', 'Tu pedido se confirma por WhatsApp, donde te indicamos los métodos de pago disponibles.'],
        ['¿Puedo cambiar o devolver un producto?', 'Las solicitudes de cambio o devolución se atienden según las políticas vigentes de la tienda. Te recomendamos revisarlas antes de comprar.'],
        ['¿Cómo elijo los productos adecuados?', 'Explora las categorías y necesidades de piel, o escríbenos por WhatsApp y te orientamos.']
    ];

    const SIN_FOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#fdf7f9"/><circle cx="200" cy="190" r="46" fill="#fbd3e1"/><text x="200" y="285" font-family="sans-serif" font-size="18" fill="#b9a6b0" text-anchor="middle">Sin imagen</text></svg>'
    );


    /* =====================================================
       2. UTILIDADES
    ===================================================== */

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

    const esc = value => tiendaEscapeHTML(value);
    const money = n => Tienda.formatPrice(n);

    const norm = s => String(s ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');

    const foto = p => /^(data:image|https?:)/.test(p.image) ? esc(p.image) : SIN_FOTO;

    const descuento = p => p.sale && p.regular ? Math.round((1 - p.sale / p.regular) * 100) : 0;

    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const puntero = matchMedia('(hover: hover) and (pointer: fine)').matches;

    const waURL = texto => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;

    let productos = [];
    const mapa = new Map();


    /* =====================================================
       3. CONTENIDO ESTÁTICO (no depende de Firebase)
    ===================================================== */

    function pintarEstatico() {

        $('#h-quick').innerHTML = '<span>Popular:</span>' + BUSQUEDAS
            .map(b => `<a href="catalogo.html?q=${encodeURIComponent(b)}">${esc(b)}</a>`)
            .join('');

        $('#h-skin').innerHTML = PIEL
            .map(s => `<a href="catalogo.html?q=${encodeURIComponent(s[2])}"><div><strong>${esc(s[0])}</strong><span>${esc(s[1])}</span></div><em aria-hidden="true">↗</em></a>`)
            .join('');

        $('#h-ings').innerHTML = INGREDIENTES
            .map(i => `<a href="catalogo.html?q=${encodeURIComponent(i)}">${esc(i)}</a>`)
            .join('');

        $('#h-faq').innerHTML = FAQ
            .map(f => `<details name="faq"><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`)
            .join('');

        ['#h-wa-promo'].forEach(id => {
            $(id).href = waURL('Hola, quisiera recibir asesoría para elegir productos de skincare.');
        });

        /* Cinta: se duplica el grupo para que el bucle no tenga saltos */
        const grupo = $('#h-marquee-group');
        grupo.insertAdjacentHTML('afterend', grupo.outerHTML.replace('id="h-marquee-group"', 'aria-hidden="true"'));

        pintarRutina('am', 0);

        datosEstructurados();
    }

    function datosEstructurados() {

        const script = document.createElement('script');

        script.type = 'application/ld+json';

        script.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Store',
            name: 'SkinBri Shop',
            description: 'Skincare coreano original en Perú',
            areaServed: 'PE'
        });

        document.head.appendChild(script);
    }


    /* =====================================================
       4. TARJETAS
    ===================================================== */

    function tarjeta(p, { mini = false } = {}) {

        const agotado = p.stock <= 0;
        const esFav = Tienda.getFavs().includes(p.id);
        const d = descuento(p);
        const url = `producto.html?id=${encodeURIComponent(p.id)}`;

        const insignia = agotado
            ? '<span class="h-badge out">Agotado</span>'
            : d
                ? `<span class="h-badge">-${d}%</span>`
                : p.isNew ? '<span class="h-badge new">Nuevo</span>' : '';

        return `
        <article class="h-card${agotado ? ' is-out' : ''}">
            <div class="h-media">
                <div class="h-badges">${insignia}</div>
                <button type="button" class="h-fav${esFav ? ' is-fav' : ''}" data-fav="${esc(p.id)}" aria-pressed="${esFav}" aria-label="${esFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
                <a href="${url}" tabindex="-1" aria-hidden="true"><img src="${foto(p)}" alt="" width="400" height="400" loading="lazy" decoding="async"></a>
                ${mini ? '' : `<button type="button" class="h-add" data-add="${esc(p.id)}"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : 'Agregar al carrito'}</button>`}
            </div>
            <div class="h-info">
                <span class="h-brand">${esc(p.brand)}</span>
                <a class="h-name" href="${url}">${esc(p.name)}</a>
                <div class="h-prices">
                    <span class="h-price">${money(p.price)}</span>
                    ${p.sale ? `<span class="h-old">${money(p.regular)}</span>` : ''}
                </div>
            </div>
        </article>`;
    }

    const vacio = texto => `<div class="h-empty">${texto}</div>`;


    /* =====================================================
       5. SECCIONES CON PRODUCTOS
    ===================================================== */

    function pintarCategorias() {

        const cats = new Map();

        productos.forEach(p => {
            const c = cats.get(p.category) || { name: p.category, n: 0, img: '' };
            c.n++;
            if (!c.img && /^(data:image|https?:)/.test(p.image)) c.img = p.image;
            cats.set(p.category, c);
        });

        const lista = [...cats.values()].sort((a, b) => b.n - a.n).slice(0, 7);

        const cont = $('#h-cats');

        cont.dataset.n = lista.length;

        cont.innerHTML = lista.length
            ? lista.map(c => `
                <a href="catalogo.html?categoria=${encodeURIComponent(c.name)}">
                    <img src="${c.img ? esc(c.img) : SIN_FOTO}" alt="" loading="lazy" decoding="async">
                    <div class="h-cat-info">
                        <div><strong>${esc(c.name)}</strong><small>${c.n} ${c.n === 1 ? 'producto' : 'productos'}</small></div>
                        <i aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></i>
                    </div>
                </a>`).join('')
            : vacio('Pronto encontrarás categorías aquí.');

        ordenarEntrada(cont);
    }

    function pintarOfertas() {

        const ofertas = productos.filter(p => p.sale && p.stock > 0).sort((a, b) => descuento(b) - descuento(a)).slice(0, 4);

        if (!ofertas.length) return void ($('#sec-deals').hidden = true);

        const cont = $('#h-deals');

        cont.innerHTML = ofertas.map(p => tarjeta(p)).join('');

        ordenarEntrada(cont);
    }

    function pintarNovedades() {

        const nuevos = productos.filter(p => p.isNew).sort((a, b) => b.date - a.date).slice(0, 4);

        if (!nuevos.length) return;

        $('#sec-nov').hidden = false;

        const cont = $('#h-nov');

        cont.innerHTML = nuevos.map(p => tarjeta(p)).join('');

        ordenarEntrada(cont);
    }

    function pintarCarrusel() {

        const listas = {
            nuevos: ['Novedades', () => productos.filter(p => p.isNew).sort((a, b) => b.date - a.date)],
            ofertas: ['En oferta', () => productos.filter(p => p.sale).sort((a, b) => descuento(b) - descuento(a))],
            baratos: ['Más accesibles', () => [...productos].filter(p => p.stock > 0).sort((a, b) => a.price - b.price)],
            todos: ['Todos', () => [...productos]]
        };

        const claves = Object.keys(listas).filter(k => listas[k][1]().length);

        const tabs = $('#h-tabs');
        const fila = $('#h-row');

        const dibujar = clave => {
            fila.innerHTML = listas[clave][1]().slice(0, 12).map(p => tarjeta(p)).join('');
            fila.scrollTo({ left: 0 });
            fila.classList.remove('h-swap');
            void fila.offsetWidth;
            fila.classList.add('h-swap');
        };

        tabs.innerHTML = claves
            .map((k, i) => `<button type="button" class="h-tab${i ? '' : ' is-on'}" data-k="${k}" role="tab" aria-selected="${!i}">${listas[k][0]}</button>`)
            .join('');

        tabs.onclick = event => {

            const boton = event.target.closest('.h-tab');

            if (!boton) return;

            $$('.h-tab', tabs).forEach(t => {
                t.classList.toggle('is-on', t === boton);
                t.setAttribute('aria-selected', String(t === boton));
            });

            dibujar(boton.dataset.k);
        };

        dibujar(claves[0]);

        const mover = dir => fila.scrollBy({ left: dir * fila.clientWidth * .8, behavior: 'smooth' });

        $('#h-prev').onclick = () => mover(-1);
        $('#h-next').onclick = () => mover(1);
    }

    function pintarMarcas() {

        const marcas = new Map();

        productos.filter(p => p.brand).forEach(p => marcas.set(p.brand, (marcas.get(p.brand) || 0) + 1));

        const lista = [...marcas].sort((a, b) => b[1] - a[1]).slice(0, 14);

        $('#h-brands').innerHTML = lista
            .map(([nombre, n]) => `<a href="catalogo.html?marca=${encodeURIComponent(nombre)}">${esc(nombre)}<small>${n}</small></a>`)
            .join('') || vacio('Pronto verás las marcas aquí.');

        /* La cinta usa las marcas reales si hay suficientes */
        if (lista.length >= 4) {

            const nombres = lista.map(([n]) => `<span>${esc(n)}</span>`).join('');

            $$('.h-marquee-group').forEach(g => { g.innerHTML = nombres; });
        }

        return marcas.size;
    }

    function pintarHero() {

        const destacados = productos
            .filter(p => /^(data:image|https?:)/.test(p.image) && p.stock > 0)
            .sort((a, b) => (descuento(b) - descuento(a)) || (b.date - a.date))
            .slice(0, 2);

        if (!destacados.length) return;

        const [a, b] = destacados;

        const poner = (id, p) => {
            const enlace = $(id);
            enlace.href = `producto.html?id=${encodeURIComponent(p.id)}`;
            enlace.querySelector('img').src = p.image;
            enlace.querySelector('img').alt = p.name;
        };

        poner('#h-art-1', a);

        if (b) poner('#h-art-2', b);

        const flotante = $('#h-float');

        flotante.href = `producto.html?id=${encodeURIComponent(a.id)}`;
        flotante.innerHTML = `<small>${esc(a.brand)}</small><b>${esc(a.name)}</b><em>${money(a.price)}</em>`;
        flotante.hidden = false;
    }

    function pintarCifras(marcas) {

        const categorias = new Set(productos.map(p => p.category)).size;

        [['#s-prod', productos.length], ['#s-brand', marcas], ['#s-cat', categorias], ['#a-prod', productos.length], ['#a-brand', marcas]]
            .forEach(([id, valor]) => {
                const el = $(id);
                el.dataset.count = valor;
                el.textContent = reducido ? valor : '0';
            });

        contadores();
    }


    /* =====================================================
       6. ARMA TU RUTINA
    ===================================================== */

    let modo = 'am';

    function pintarRutina(nuevoModo, indice) {

        modo = nuevoModo;

        const pasos = RUTINA[modo];
        const paso = pasos[indice];

        $('#h-seg').dataset.mode = modo;

        $$('#h-seg button').forEach(b => {
            const activo = b.dataset.mode === modo;
            b.classList.toggle('is-on', activo);
            b.setAttribute('aria-selected', String(activo));
        });

        $('#h-steps').innerHTML = pasos
            .map((p, i) => `<li><button type="button" data-i="${i}" class="${i === indice ? 'is-on' : ''}" aria-pressed="${i === indice}"><div>${esc(p[0])}<span>${esc(p[1])}</span></div></button></li>`)
            .join('');

        const claves = paso[2].map(norm);

        const encontrados = productos
            .filter(p => p.stock > 0 && claves.some(k => norm(`${p.name} ${p.category} ${p.description}`).includes(k)))
            .slice(0, 3);

        const panel = $('#h-panel');

        panel.innerHTML = `
            <div class="h-panel-head">
                <div><h3>${esc(paso[0])}</h3><p>${esc(paso[1])}</p></div>
                <a class="h-link" href="catalogo.html?q=${encodeURIComponent(paso[2][0])}">Ver todos en el catálogo</a>
            </div>
            <div class="h-mini">
                ${encontrados.length
                    ? encontrados.map(p => tarjeta(p, { mini: true })).join('')
                    : vacio(productos.length ? 'Aún no hay productos de este paso. <a href="catalogo.html">Explora el catálogo</a>.' : 'Cargando productos…')}
            </div>`;

        panel.querySelector('.h-panel-head').classList.add('h-swap');
        panel.querySelector('.h-mini').classList.add('h-swap');
    }


    /* =====================================================
       7. EVENTOS
    ===================================================== */

    function eventos() {

        $('#h-search').addEventListener('submit', event => {
            event.preventDefault();
            const q = $('#h-q').value.trim();
            location.href = 'catalogo.html' + (q ? '?q=' + encodeURIComponent(q) : '');
        });

        $('#h-seg').addEventListener('click', event => {
            const boton = event.target.closest('[data-mode]');
            if (boton) pintarRutina(boton.dataset.mode, 0);
        });

        $('#h-steps').addEventListener('click', event => {
            const boton = event.target.closest('[data-i]');
            if (boton) pintarRutina(modo, Number(boton.dataset.i));
        });

        document.addEventListener('click', event => {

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

            const fav = event.target.closest('[data-fav]');

            if (fav) {

                const activo = Tienda.toggleFav(fav.dataset.fav);

                $$(`[data-fav="${CSS.escape(fav.dataset.fav)}"]`).forEach(b => {
                    b.classList.toggle('is-fav', activo);
                    b.setAttribute('aria-pressed', String(activo));
                    b.setAttribute('aria-label', activo ? 'Quitar de favoritos' : 'Agregar a favoritos');
                });

                fav.classList.remove('pop');
                void fav.offsetWidth;
                fav.classList.add('pop');

                Tienda.toast(activo ? 'Guardado en favoritos' : 'Quitado de favoritos');
            }
        });

        /* Newsletter */

        $('#h-nl').addEventListener('submit', event => {

            event.preventDefault();

            const campo = $('#h-nl-mail');
            const msg = $('#h-nl-msg');
            const correo = campo.value.trim();

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
                campo.classList.add('is-bad');
                msg.className = 'h-msg bad';
                msg.textContent = 'Ingresa un correo válido.';
                return;
            }

            campo.classList.remove('is-bad');

            try {
                const lista = JSON.parse(localStorage.getItem('skinbri_suscriptores')) || [];
                if (!lista.includes(correo)) lista.push(correo);
                localStorage.setItem('skinbri_suscriptores', JSON.stringify(lista));
            } catch (error) {}

            msg.className = 'h-msg ok';
            msg.textContent = '¡Gracias! Te contactaremos pronto.';

            event.target.reset();
        });
    }


    /* =====================================================
       8. ANIMACIONES
    ===================================================== */

    /* Escalonado: cada hijo recibe su posición (--i) */
    function ordenarEntrada(contenedor) {

        [...contenedor.children].forEach((hijo, i) => hijo.style.setProperty('--i', i));

        if (contenedor.closest('[data-rv].in')) contenedor.classList.add('in');
    }

    function revelar() {

        $$('[data-stagger]').forEach(c => ordenarEntrada(c));

        if (!('IntersectionObserver' in window) || reducido) {
            $$('[data-rv], [data-stagger]').forEach(el => el.classList.add('in'));
            return;
        }

        const io = new IntersectionObserver(entradas => {
            entradas.forEach(e => {
                if (!e.isIntersecting) return;
                e.target.classList.add('in');
                io.unobserve(e.target);
            });
        }, { threshold: .08, rootMargin: '0px 0px -40px 0px' });

        $$('[data-rv]').forEach(el => io.observe(el));
    }

    function contadores() {

        if (reducido) return;

        $$('[data-count]').forEach(el => {

            if (el._visto) return;

            el._visto = true;

            const io = new IntersectionObserver(([entrada]) => {

                if (!entrada.isIntersecting) return;

                io.disconnect();

                const inicio = performance.now();

                const paso = ahora => {
                    const t = Math.min((ahora - inicio) / 1400, 1);
                    el.textContent = Math.round((1 - Math.pow(1 - t, 3)) * Number(el.dataset.count));
                    if (t < 1) requestAnimationFrame(paso);
                };

                requestAnimationFrame(paso);

            }, { threshold: .5 });

            el.textContent = '0';

            io.observe(el);
        });
    }

    function scrollEfectos() {

        const barra = $('#h-progress');
        const movibles = $$('[data-speed]');

        let pendiente = false;

        const actualizar = () => {

            pendiente = false;

            const max = document.documentElement.scrollHeight - innerHeight;

            barra.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;

            if (!reducido && scrollY < innerHeight * 1.2) {
                movibles.forEach(el => {
                    el.style.transform = `translate3d(0, ${scrollY * Number(el.dataset.speed) * -3}px, 0)`;
                });
            }
        };

        addEventListener('scroll', () => {
            if (pendiente) return;
            pendiente = true;
            requestAnimationFrame(actualizar);
        }, { passive: true });

        actualizar();
    }

    /* Botones con efecto imán (solo mouse) */
    function botonesIman() {

        if (reducido || !puntero) return;

        $$('.h-btn').forEach(btn => {

            btn.addEventListener('mousemove', event => {
                const r = btn.getBoundingClientRect();
                btn.style.setProperty('--mx', ((event.clientX - r.left - r.width / 2) / r.width * 10) + 'px');
                btn.style.setProperty('--my', ((event.clientY - r.top - r.height / 2) / r.height * 10) + 'px');
            }, { passive: true });

            btn.addEventListener('mouseleave', () => {
                btn.style.setProperty('--mx', '0px');
                btn.style.setProperty('--my', '0px');
            });
        });
    }


    /* =====================================================
       9. ARRANQUE
    ===================================================== */

    function falla() {

        ['#h-cats', '#h-row'].forEach(id => {
            $(id).innerHTML = vacio('No pudimos cargar los productos. Revisa tu conexión e inténtalo de nuevo. <a href="catalogo.html">Ir al catálogo</a>');
        });

        $('#sec-deals').hidden = true;
    }

    async function iniciar() {

        pintarEstatico();
        eventos();
        revelar();
        scrollEfectos();
        botonesIman();

        productos = await Tienda.getCatalog();

        if (!productos.length) return falla();

        productos.forEach(p => mapa.set(p.id, p));

        pintarHero();
        pintarCategorias();
        pintarOfertas();
        pintarCarrusel();
        pintarNovedades();

        const marcas = pintarMarcas();

        pintarCifras(marcas);

        pintarRutina(modo, 0);
    }

    iniciar();

})();