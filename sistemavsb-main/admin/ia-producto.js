/* =====================================================
   ASISTENTE IA PARA PRODUCTOS (admin)
   Archivo: ia-productos.js
   Busca el producto en la web (Tavily), lo ordena con IA (Groq)
   y rellena el formulario "Agregar producto".

   - Las claves NO van en el código: se pegan en el mismo cuadro
     ("Claves API") y se guardan solo en este navegador.
   - Reemplaza al asistente anterior: si ya existe otro cuadro de IA
     en el formulario, este lo quita para no tener dos.
   - Cualquier error se muestra en el cuadro y en la consola (F12).
===================================================== */

(() => {
    'use strict';

    const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
    const GROQ_MODEL = 'openai/gpt-oss-120b';
    const TAVILY_URL = 'https://api.tavily.com/search';

    const KEY_TAVILY = 'vsb-tavily-key';
    const KEY_GROQ = 'vsb-groq-key';
    const CACHE_KEY = 'vsb_ia_cache_v3';

    const CATEGORIAS_DEFAULT = ['Skincare', 'Maquillaje', 'Cabello', 'Corporal', 'Perfumes', 'Accesorios'];
    const TIPOS_PIEL = ['Todas', 'Normal', 'Seca', 'Grasa', 'Mixta', 'Sensible'];

    const $ = id => document.getElementById(id);

    const leer = k => { try { return (localStorage.getItem(k) || '').trim(); } catch (e) { return ''; } };
    const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };


    /* ---------- CACHÉ (7 días) ---------- */

    const cacheGet = q => {
        try {
            const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            const hit = c[q.toLowerCase().trim()];
            return hit && Date.now() - hit._ts < 7 * 864e5 ? hit : null;
        } catch (e) { return null; }
    };

    const cacheSet = (q, data) => {
        try {
            const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            c[q.toLowerCase().trim()] = { ...data, _ts: Date.now() };
            localStorage.setItem(CACHE_KEY, JSON.stringify(c));
        } catch (e) {}
    };


    /* ---------- LLAMADAS A LAS APIS ---------- */

    async function pedir(nombre, url, opciones) {

        let res;

        try {
            res = await fetch(url, opciones);
        } catch (e) {
            throw new Error(`No se pudo conectar con ${nombre}. Revisa tu internet o si una extensión (adblock, escudo de Brave) está bloqueando la petición.`);
        }

        if (res.status === 401 || res.status === 403) throw new Error(`La clave de ${nombre} no es válida o fue revocada. Pega una nueva en "Claves API".`);
        if (res.status === 429) throw new Error(`${nombre} llegó a su límite de uso. Espera un minuto e inténtalo otra vez.`);

        let data = null;

        try { data = await res.json(); } catch (e) {}

        if (!res.ok) {
            const detalle = data && (data.error && (data.error.message || data.error) || data.detail && (data.detail.error || data.detail) || data.message);
            throw new Error(`${nombre} respondió con error ${res.status}${detalle ? ': ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`);
        }

        return data;
    }

    async function categoriasReales() {

        try {
            if (typeof getCategories === 'function') {
                const lista = (await getCategories()).map(c => c && c.name).filter(Boolean);
                if (lista.length) return lista;
            }
        } catch (e) {}

        return CATEGORIAS_DEFAULT;
    }

    const aNumero = v => {
        const m = String(v ?? '').replace(/[^\d.]/g, '');
        return m ? Number(m) : '';
    };

    function limpiar(info, consulta, categorias) {

        info = info && typeof info === 'object' ? info : {};

        info.brand = String(info.brand || '').trim();
        info.name = String(info.name || '').trim();

        if (info.name && info.brand && info.name.toLowerCase().startsWith(info.brand.toLowerCase() + ' ')) {
            info.name = info.name.slice(info.brand.length).trim();
        }

        if (!info.name) info.name = consulta;

        info.price = aNumero(info.price);
        info.cost = '';
        info.stock = aNumero(info.stock) || 0;
        info.minStock = aNumero(info.minStock) || 5;

        const cat = categorias.find(c => c.toLowerCase() === String(info.category || '').toLowerCase().trim());
        info.category = cat || categorias.find(c => /skin/i.test(c)) || categorias[0] || '';

        const piel = TIPOS_PIEL.find(t => t.toLowerCase() === String(info.skin || '').toLowerCase().trim());
        info.skin = piel || 'Todas';

        info.description = String(info.description || '').slice(0, 500);
        info.volume = String(info.volume || '').trim();
        info.ingredients = Array.isArray(info.ingredients) ? info.ingredients.join(', ') : String(info.ingredients || '');
        info.usage = Array.isArray(info.usage) ? info.usage.join('\n') : String(info.usage || '');

        return info;
    }

    async function buscarInfo(consulta, avisar) {

        const guardado = cacheGet(consulta);

        if (guardado) return guardado;

        const tavily = leer(KEY_TAVILY);
        const groq = leer(KEY_GROQ);

        if (!tavily || !groq) {
            throw new Error('Faltan las claves. Abre "Claves API", pega la de Tavily y la de Groq, y guarda.');
        }

        avisar('Buscando en la web…');

        const web = await pedir('Tavily', TAVILY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tavily}` },
            body: JSON.stringify({
                query: `${consulta} skincare coreano ingredientes precio`,
                search_depth: 'advanced',
                include_answer: true,
                include_images: true,
                max_results: 6
            })
        });

        const contexto = [web.answer || '', ...(web.results || []).map(r => `[${r.title}] ${r.content}`)].join('\n\n').trim();

        if (!contexto) throw new Error('No se encontró información en la web para ese nombre. Prueba con el nombre completo y la marca.');

        avisar('Ordenando los datos con IA…');

        const categorias = await categoriasReales();

        const ia = await pedir('Groq', GROQ_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groq}` },
            body: JSON.stringify({
                model: GROQ_MODEL,
                temperature: 0.1,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: 'Eres un experto en K-beauty. Respondes SIEMPRE en español. Devuelves SOLO un JSON válido, sin texto extra.' },
                    {
                        role: 'user',
                        content: `Analiza esta información real sobre "${consulta}":
"""
${contexto.slice(0, 12000)}
"""
Devuelve SOLO un JSON con esta estructura:
{"name":"","brand":"","category":"","price":"","cost":"","stock":"","minStock":"","description":"","volume":"","skin":"","ingredients":"","usage":""}

REGLAS:
1. name: nombre del producto SIN la marca.
2. brand: solo la marca (ej. "Anua"). Si no la identificas, "".
3. category: UNA de: ${categorias.join(', ')}.
4. price: precio en soles (S/) solo si aparece en el texto; si no, "".
5. cost: siempre "".
6. stock: 0. minStock: 5.
7. description: 2 o 3 oraciones atractivas, sin prometer resultados médicos.
8. volume: por ejemplo "40ml"; si no aparece, "".
9. skin: UNA de: ${TIPOS_PIEL.join(', ')}. Si no es específico, "Todas".
10. ingredients: 3 a 5 ingredientes que aparezcan en el texto. No inventes.
11. usage: 3 o 4 pasos de uso.
Es mejor dejar "" que inventar.`
                    }
                ]
            })
        });

        let info;

        try {
            info = JSON.parse(ia.choices[0].message.content);
        } catch (e) {
            throw new Error('La IA devolvió una respuesta que no se pudo leer. Inténtalo de nuevo.');
        }

        info = limpiar(info, consulta, categorias);

        const malas = /logo|icon|favicon|banner|avatar|sprite|placeholder/i;

        info._imageUrl = (web.images || [])
            .map(i => (typeof i === 'string' ? i : i && i.url))
            .find(u => u && /^https?:\/\//i.test(u) && !malas.test(u)) || '';

        cacheSet(consulta, info);

        return info;
    }


    /* ---------- RELLENAR EL FORMULARIO ---------- */

    async function rellenar(info, consulta, avisar) {

        const poner = (id, valor) => { const el = $(id); if (el) el.value = valor; };

        poner('product-name', info.name || consulta);
        poner('product-price', info.price === '' ? '' : info.price);
        poner('product-cost', '');
        poner('product-stock', info.stock || 0);
        poner('product-min-stock', info.minStock || 5);
        poner('product-description', info.description || '');

        const cat = $('product-category');

        if (cat && info.category) {
            const opt = [...cat.options].find(o => o.value.toLowerCase() === info.category.toLowerCase() || o.text.toLowerCase() === info.category.toLowerCase());
            if (opt) cat.value = opt.value;
        }

        /* Datos extra que script.js guarda junto al producto */
        window.__iaExtras = {
            brand: info.brand || '',
            volume: info.volume || '',
            skin: info.skin || '',
            ingredients: info.ingredients || '',
            usage: info.usage || ''
        };

        if (info._imageUrl && typeof currentProductImage !== 'undefined' && !currentProductImage) {

            avisar('Descargando la imagen…');

            const vista = $('image-preview');
            const img = $('preview-image');

            if (vista && img) { img.src = info._imageUrl; vista.style.display = 'block'; }

            try {
                const blob = await (await fetch(info._imageUrl, { mode: 'cors' })).blob();

                currentProductImage = await new Promise((ok, no) => {
                    const lector = new FileReader();
                    lector.onload = () => ok(lector.result);
                    lector.onerror = no;
                    lector.readAsDataURL(blob);
                });

            } catch (e) {
                /* Si la web no deja descargarla, se guarda el enlace */
                currentProductImage = info._imageUrl;
            }
        }
    }


    /* ---------- CUADRO EN EL FORMULARIO ---------- */

    function montar() {

        const form = $('product-form');

        if (!form || form.querySelector('.ia-box')) return;

        /* Quita cualquier asistente anterior que ya esté en el formulario */

        ['ia-product-query', 'ia-query'].forEach(id => {

            const viejo = $(id);

            if (!viejo) return;

            let caja = viejo.closest('#product-form > *') || viejo.parentElement;

            if (caja && caja !== form) caja.remove();
        });

        form.querySelectorAll('.ia-search-box').forEach(c => c.remove());

        const caja = document.createElement('div');

        caja.className = 'ia-box';
        caja.style.cssText = 'margin-bottom:18px;padding:14px;border:1px dashed #3498db;border-radius:12px;background:#f0f9ff;color:#1c2b36';

        caja.innerHTML = `
            <label for="ia-q" style="display:block;margin-bottom:8px;font-size:14px;font-weight:700;color:#1d6fa5">✨ Asistente IA — Rellenar automáticamente</label>
            <div style="display:flex;gap:8px">
                <input type="text" id="ia-q" placeholder="Ej: Anua Heartleaf 77% Soothing Toner" autocomplete="off" style="flex:1;min-width:0;padding:11px 14px;border:1px solid #cfe3f1;border-radius:10px;font-size:14px">
                <button type="button" id="ia-go" style="padding:0 20px;border:0;border-radius:10px;background:#2b8ccd;color:#fff;font-weight:700;cursor:pointer">Buscar</button>
            </div>
            <p id="ia-st" role="status" style="margin:8px 0 0;font-size:13px;line-height:1.5;min-height:1.2em"></p>
            <details id="ia-keys" style="margin-top:8px;font-size:13px">
                <summary style="cursor:pointer;color:#1d6fa5;font-weight:600">Claves API</summary>
                <div style="display:grid;gap:8px;margin-top:8px">
                    <input type="password" id="ia-k-tavily" placeholder="Clave de Tavily (tvly-...)" autocomplete="off" style="padding:9px 12px;border:1px solid #cfe3f1;border-radius:8px">
                    <input type="password" id="ia-k-groq" placeholder="Clave de Groq (gsk_...)" autocomplete="off" style="padding:9px 12px;border:1px solid #cfe3f1;border-radius:8px">
                    <button type="button" id="ia-k-save" style="justify-self:start;padding:8px 16px;border:0;border-radius:8px;background:#1d6fa5;color:#fff;font-weight:600;cursor:pointer">Guardar claves</button>
                    <small style="color:#52677a">Se guardan solo en este navegador. No se envían a ningún otro sitio.</small>
                </div>
            </details>`;

        form.prepend(caja);

        const q = $('ia-q');
        const ir = $('ia-go');
        const st = $('ia-st');
        const claves = $('ia-keys');

        const mostrar = (texto, tipo) => {
            st.textContent = texto;
            st.style.color = tipo === 'error' ? '#b42318' : tipo === 'ok' ? '#157347' : '#44596b';
        };

        /* Si faltan claves, el panel aparece abierto */
        if (!leer(KEY_TAVILY) || !leer(KEY_GROQ)) {
            claves.open = true;
            mostrar('Primero pega tus claves de Tavily y Groq y guárdalas.', 'info');
        }

        $('ia-k-save').addEventListener('click', () => {

            const t = $('ia-k-tavily').value.trim();
            const g = $('ia-k-groq').value.trim();

            if (t) guardar(KEY_TAVILY, t);
            if (g) guardar(KEY_GROQ, g);

            $('ia-k-tavily').value = '';
            $('ia-k-groq').value = '';

            const faltan = [!leer(KEY_TAVILY) && 'Tavily', !leer(KEY_GROQ) && 'Groq'].filter(Boolean);

            if (faltan.length) return mostrar('Todavía falta la clave de ' + faltan.join(' y ') + '.', 'error');

            claves.open = false;
            mostrar('Claves guardadas. Ya puedes buscar.', 'ok');
        });

        const buscar = async () => {

            const consulta = q.value.trim();

            if (!consulta) return mostrar('Escribe el nombre del producto.', 'error');

            ir.disabled = true;
            ir.style.opacity = '.6';

            try {
                const info = await buscarInfo(consulta, t => mostrar(t, 'info'));

                await rellenar(info, consulta, t => mostrar(t, 'info'));

                mostrar('✅ Datos cargados. Revisa y completa el costo y el stock antes de guardar.', 'ok');

            } catch (e) {
                console.error('[IA productos]', e);
                mostrar('❌ ' + (e && e.message ? e.message : 'Ocurrió un error.'), 'error');

            } finally {
                ir.disabled = false;
                ir.style.opacity = '';
            }
        };

        ir.addEventListener('click', buscar);

        q.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); buscar(); }
        });
    }

    /* El modal puede crearse antes o después: se intenta ahora, al cargar y cada vez que se abre */

    const intentar = () => { try { montar(); } catch (e) { console.error('[IA productos]', e); } };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', intentar);
    else intentar();

    window.addEventListener('load', intentar);
    document.addEventListener('click', e => { if (e.target.closest('#add-product-btn, [onclick*="openProductModal"], [onclick*="editProduct"]')) setTimeout(intentar, 80); });
    document.addEventListener('vsb-ready', intentar);

    const observador = new MutationObserver(() => { if ($('product-form') && !$('product-form').querySelector('.ia-box')) intentar(); });
    observador.observe(document.documentElement, { childList: true, subtree: true });

})();