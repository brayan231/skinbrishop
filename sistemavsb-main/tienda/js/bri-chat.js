/* =====================================================
   VRIANA — ASESORA DE CUIDADO DE LA PIEL (chat flotante)
   Archivo: js/bri-chat.js   ·   Estilos: ../bri-chat.css
   (se llama bri-chat.js porque tu header.js lo carga con ese nombre)

   - Su prioridad es AYUDAR: explica, orienta y resuelve dudas de
     cuidado de la piel. Los productos solo los muestra si la persona
     los pide o toca "Ver productos".
   - Funciona sin claves con una base de consejos propia.
   - Con una clave de Groq (o tu servidor intermediario) conversa
     libremente con IA.
===================================================== */

(() => {
    'use strict';

    if (window.__briChatCargado) return;

    window.__briChatCargado = true;

    /* ---------- AJUSTES ---------- */

    const CFG = {

        NOMBRE: 'Vriana',

        whatsapp: '51942571921',

        envioGratis: 150,

        /* Foto o ilustración de Vriana. Pon aquí la ruta de tu imagen (relativa a la carpeta tienda),
           por ejemplo: 'img/vriana.png'. Si lo dejas vacío se usa la ilustración incluida. */

        AVATAR: '',

        /* IA opcional (déjalos vacíos para usar solo la base de consejos).
           ENDPOINT: dirección de tu servidor intermediario (recomendado en una web pública).
           GROQ_KEY: clave de Groq. En una web pública cualquiera podría verla. */

        ENDPOINT: '',
        GROQ_KEY: '',
        MODELO: 'openai/gpt-oss-120b'
    };

    const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

    const SCRIPT = document.currentScript && document.currentScript.src;
    const RAIZ = SCRIPT ? new URL('../', SCRIPT) : new URL('./', location.href);
    const url = ruta => new URL(ruta, RAIZ).href;


    /* ---------- UTILIDADES ---------- */

    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);

    const norm = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

    const money = n => 'S/ ' + Number(n || 0).toFixed(2);

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const SIN_FOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#fdf7f9"/><circle cx="60" cy="56" r="16" fill="#fbd3e1"/></svg>');

    const foto = p => /^(data:image|https?:)/.test(p.image) ? p.image : SIN_FOTO;

    const clave = () => {
        try { return CFG.GROQ_KEY || localStorage.getItem('bri-groq-key') || ''; } catch (e) { return CFG.GROQ_KEY; }
    };

    const hayIA = () => !!(CFG.ENDPOINT || clave());


    /* ---------- CONOCIMIENTO ---------- */

    const PIELES = [
        ['grasa', /gras|oily|aceitos|brillo/],
        ['seca', /\bsec[ao]|reseca|deshidrat|\bdry/],
        ['mixta', /mixt|combinad/],
        ['sensible', /sensib|irrit|rojez|enrojec|reactiv|ardor/],
        ['normal', /\bnormal/]
    ];

    const NOMBRE_PIEL = { grasa: 'piel grasa', seca: 'piel seca', mixta: 'piel mixta', sensible: 'piel sensible', normal: 'piel normal' };

    const PREOCUPACIONES = {
        acne: { texto: 'acné e imperfecciones', q: /acne|grano|espinilla|imperfec|puntos? negros?|comedon/, p: /acne|imperfec|sebo|salicil|bha|centella|heartleaf|tea ?tree|cica|calm|poro|niacin/ },
        manchas: { texto: 'manchas y luminosidad', q: /mancha|hiperpig|opaca|aclarar|luminos|ilumin|tono desigual|glow|brillo en la piel/, p: /mancha|aclar|ilumin|tone|tono|vitamina c|niacin|arbutin|glutation|pdrn|tranex|txa|brightening|glow|propol/ },
        arrugas: { texto: 'líneas de expresión y firmeza', q: /arruga|antiedad|anti ?edad|envejec|lineas? de expres|firmeza|flacidez|colageno|retinol/, p: /arruga|antiedad|colageno|retinol|peptid|firm|lifting|adenosin|collagen|wrinkle/ },
        poros: { texto: 'poros y textura', q: /poros?|textura|puntos? negros?/, p: /poro|pore|niacin|bha|sebo|textura/ },
        hidratacion: { texto: 'hidratación', q: /hidrat|resec|reseca|deshidrat|humect|tirantez|\bsec[ao]\b/, p: /hidrat|humect|hialur|hyalur|ceramid|moistur|barrier|barrera|aloe/ },
        calma: { texto: 'calmar y reparar la piel', q: /calmar|irrit|rojez|enrojec|repar|sensib|barrera/, p: /calm|cica|centella|repar|barrier|barrera|panthenol|allantoin|soothing|madecas/ },
        sol: { texto: 'protección solar', q: /protector|bloqueador|solar|\bspf|sunscreen|sol\b/, p: /protector|bloqueador|solar|spf|sunscreen|sun\b|pa\+/ },
        ojeras: { texto: 'contorno de ojos', q: /ojeras?|contorno|bolsas?|ojos/, p: /contorno|ojos|eye|ojera/ }
    };

    const CATEGORIAS = [
        { k: 'limpiador', texto: 'limpiadores', q: /limpiad|limpiar|limpieza|lavar|desmaquill|espuma|cleans/, p: /limpiad|cleans|espuma|desmaquill|foam|wash/ },
        { k: 'tonico', texto: 'tónicos y esencias', q: /tonic|toner|esencia/, p: /tonic|toner|esencia|essence|mist|bruma/ },
        { k: 'serum', texto: 'sérums y ampollas', q: /serum|suero|ampolla|ampoule/, p: /serum|suero|ampolla|ampoule/ },
        { k: 'hidratante', texto: 'hidratantes', q: /hidratante|crema|gel crema|emulsion/, p: /hidratante|crema|cream|gel|emulsion|moistur/ },
        { k: 'protector', texto: 'protectores solares', q: /protector|bloqueador|solar|spf|sunscreen/, p: /protector|bloqueador|solar|spf|sunscreen|sun/ },
        { k: 'mascarilla', texto: 'mascarillas', q: /mascarilla|mask|parche|patch/, p: /mascarilla|mask|parche|patch/ },
        { k: 'exfoliante', texto: 'exfoliantes', q: /exfoliant|peeling|scrub/, p: /exfoliant|peeling|scrub|aha|bha/ },
        { k: 'ojos', texto: 'contorno de ojos', q: /contorno|ojos/, p: /contorno|ojos|eye/ }
    ];

    const PASOS_RUTINA = [
        { k: 'limpiador', etiqueta: 'Paso 1 · Limpiar' },
        { k: 'tonico', etiqueta: 'Paso 2 · Preparar' },
        { k: 'serum', etiqueta: 'Paso 3 · Tratar' },
        { k: 'hidratante', etiqueta: 'Paso 4 · Hidratar' },
        { k: 'protector', etiqueta: 'Paso 5 · Proteger (de día)' }
    ];

    const SERIO = /cistic|infecc|herida|sangr|alergia|reaccion|dolor|hinchaz|quemadura|dermatitis|rosacea|eccema|psoriasis|embaraz|lactan/;


    /* ---------- ESTADO ---------- */

    let catalogo = null;
    let abierto = false;
    let ocupado = false;

    let ctx = { piel: '', pref: '', cat: '', marca: '', max: 0, ofertas: false, offset: 0 };

    const historial = [];

    const porId = new Map();

    const el = {};


    /* ---------- CATÁLOGO ---------- */

    async function cargarCatalogo() {

        if (catalogo) return catalogo;

        for (let i = 0; i < 40 && !(window.Tienda && window.Tienda.getCatalog); i++) await sleep(150);

        try {
            catalogo = window.Tienda ? await window.Tienda.getCatalog() : [];
        } catch (e) {
            catalogo = [];
        }

        catalogo.forEach(p => porId.set(String(p.id), p));

        return catalogo;
    }

    const texto = p => norm([p.name, p.brand, p.category, p.model, p.concern, p.tags, p.description].join(' '));

    const pielDe = p => (p.skin || []).map(norm);


    /* ---------- ENTENDER EL MENSAJE ---------- */

    function entender(mensaje, previo) {

        const t = norm(mensaje);

        const n = { ...previo };

        PIELES.forEach(([k, re]) => { if (re.test(t)) n.piel = k; });

        Object.entries(PREOCUPACIONES).forEach(([k, d]) => { if (d.q.test(t)) n.pref = k; });

        CATEGORIAS.forEach(c => { if (c.q.test(t)) n.cat = c.k; });

        if (n.pref === 'sol' && !CATEGORIAS.some(c => c.q.test(t))) n.cat = 'protector';

        const marca = (catalogo || []).map(p => p.brand).filter(Boolean).find(b => norm(b).length > 2 && t.includes(norm(b)));
        if (marca) n.marca = marca;

        const m = t.match(/(?:menos de|hasta|maximo|max|bajo|no mas de|presupuesto(?: de)?)\s*(?:s\/?\.?\s*)?(\d{2,4})/);
        if (m) n.max = Number(m[1]);

        if (/oferta|descuento|promo|rebaja|barato|economic/.test(t)) n.ofertas = true;

        return n;
    }

    const hayCriterios = c => !!(c.piel || c.pref || c.cat || c.marca || c.max || c.ofertas);


    /* ---------- PUNTUAR PRODUCTOS ---------- */

    function puntuar(p, c) {

        if (c.max && p.price > c.max) return -Infinity;

        let s = 0;
        const t = texto(p);

        if (c.piel) {
            const pp = pielDe(p);
            if (pp.includes(c.piel)) s += 3;
            else if (pp.some(x => /^todas?/.test(x))) s += 1;
            else if (pp.length) s -= 3;
        }

        if (c.pref) {
            const d = PREOCUPACIONES[c.pref];
            if (d.p.test(t)) s += 4;
            if (p.concern && d.q.test(norm(p.concern))) s += 2;
        }

        if (c.cat && c.cat !== 'protector' && (/bloqueador|protector|solar|sunscreen/.test(norm(p.category)) || /\bspf\b/.test(norm(p.name)))) return -Infinity;

        if (c.cat) {
            const d = CATEGORIAS.find(x => x.k === c.cat);
            if (d && d.p.test(norm(p.category + ' ' + p.name))) s += 5;
            else s -= 2;
        }

        if (c.marca && norm(p.brand) === norm(c.marca)) s += 5;

        if (c.ofertas && p.sale) s += 3;

        if (p.sale) s += .3;
        if (p.stock <= 0) s -= 6;

        return s;
    }

    function recomendar(c, cantidad = 3, offset = 0) {

        const lista = catalogo
            .map(p => [p, puntuar(p, c)])
            .filter(([, s]) => s > -Infinity)
            .sort((a, b) => b[1] - a[1]);

        let utiles = lista.filter(([, s]) => s > (hayCriterios(c) ? 1 : -1));

        /* Si pidió una categoría (ej. protector), solo esas: sin mezclar otros productos */
        if (c.cat) {
            const def = CATEGORIAS.find(x => x.k === c.cat);
            const exactos = def ? utiles.filter(([p]) => def.p.test(norm(p.category + ' ' + p.name))) : [];
            if (exactos.length) utiles = exactos;
        }

        return utiles.slice(offset, offset + cantidad).map(([p]) => p);
    }

    function destacados(cantidad = 3) {

        return catalogo
            .filter(p => p.stock > 0)
            .sort((a, b) => (b.sale ? 1 : 0) - (a.sale ? 1 : 0) || (b.date - a.date))
            .slice(0, cantidad);
    }

    function porQue(p, c) {

        const razones = [];
        const pp = pielDe(p);

        if (c.piel && (pp.includes(c.piel) || pp.some(x => /^todas?/.test(x)))) razones.push(pp.includes(c.piel) ? `Pensado para ${NOMBRE_PIEL[c.piel]}` : 'Apto para todo tipo de piel');
        if (c.pref && PREOCUPACIONES[c.pref].p.test(texto(p))) razones.push(`Ayuda con ${PREOCUPACIONES[c.pref].texto}`);
        if (p.sale) razones.push(`En oferta (-${Math.round((1 - p.sale / p.regular) * 100)}%)`);
        if (p.saleType === 'preorder') razones.push('Preventa');

        return razones.slice(0, 2).join(' · ');
    }

    function descripcionCriterios(c) {

        const partes = [];

        if (c.piel) partes.push(NOMBRE_PIEL[c.piel]);
        if (c.pref) partes.push(PREOCUPACIONES[c.pref].texto);
        if (c.cat) partes.push(CATEGORIAS.find(x => x.k === c.cat).texto);
        if (c.marca) partes.push(c.marca);
        if (c.max) partes.push(`hasta ${money(c.max)}`);
        if (c.ofertas) partes.push('en oferta');

        return partes.join(', ');
    }

    function rutina(c) {

        const usados = new Set();

        return PASOS_RUTINA.map(paso => {

            const cc = { ...c, cat: paso.k, pref: (paso.k === 'protector' || c.pref === 'sol' || c.pref === 'ojeras') ? '' : c.pref, max: 0, ofertas: false };

            const elegido = recomendar(cc, 4).find(p => !usados.has(p.id) && p.stock > 0);

            if (elegido) usados.add(elegido.id);

            return elegido ? { paso, producto: elegido } : null;

        }).filter(Boolean);
    }


    /* ---------- AVATAR DE VRIANA ---------- */

    /* Ilustración original (se usa si no hay foto en CFG.AVATAR) */

    const RETRATO = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <defs>
            <linearGradient id="vr-fondo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde8ef"/><stop offset="1" stop-color="#f7b7d0"/></linearGradient>
            <linearGradient id="vr-pelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2c2a"/><stop offset="1" stop-color="#2e1a1a"/></linearGradient>
        </defs>
        <rect width="100" height="100" fill="#f9d3e1"/>
        <path d="M50 14c-19 0-30 13-29 33 1 16-3 30-8 42h74c-5-12-9-26-8-42 1-20-10-33-29-33z" fill="#3a2220"/>
        <path d="M14 104c2-18 16-24 36-24s34 6 36 24z" fill="#d9558c"/>
        <path d="M43 76h14v12c-3 3-11 3-14 0z" fill="#e9a98a"/>
        <ellipse cx="50" cy="56" rx="19" ry="23" fill="#f6cdb3"/>
        <path d="M29 56C27 33 37 20 52 20c15 0 24 12 21 36-1-9-4-16-9-20-9 2-20 3-28 8-4 3-6 8-7 12z" fill="#3a2220"/>
        <path d="M33 38c6-9 20-13 30-6" stroke="#6b403a" stroke-width="1.2" fill="none" opacity=".5" stroke-linecap="round"/>
        <ellipse cx="42" cy="58" rx="2.2" ry="2.6" fill="#2e1a1a"/>
        <ellipse cx="58" cy="58" rx="2.2" ry="2.6" fill="#2e1a1a"/>
        <path d="M38.5 54.5q3.5-2.4 7 0M54.5 54.5q3.5-2.4 7 0" stroke="#2e1a1a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <circle cx="36" cy="65" r="4" fill="#f5a3b5" opacity=".5"/>
        <circle cx="64" cy="65" r="4" fill="#f5a3b5" opacity=".5"/>
        <path d="M43.5 70q6.5 6 13 0" stroke="#b83e72" stroke-width="2" fill="none" stroke-linecap="round"/>
        <circle cx="31.5" cy="66" r="1.8" fill="#fff"/>
        <circle cx="68.5" cy="66" r="1.8" fill="#fff"/>
    </svg>`;

    const cara = () => `<span class="brc-face">${RETRATO}${CFG.AVATAR ? `<img src="${esc(url(CFG.AVATAR))}" alt="" onerror="this.remove()">` : ''}</span>`;


    /* ---------- BASE DE CONSEJOS ---------- */

    /* Cada tema: re = palabras que lo activan, html = respuesta, ctx = filtro para "Ver productos", sig = temas relacionados */

    const KB = [
        { id: 'quien', chip: 'Quién eres', re: /quien eres|como te llamas|tu nombre|eres (real|humana|una persona|una ia|un robot|ia)|eres vriana/,
          html: 'Soy <b>Vriana</b>, la asesora virtual de SkinBri Shop. Soy una inteligencia artificial: no soy una persona ni dermatóloga. Te doy orientación general sobre el cuidado de la piel, sin compromiso de compra.', sig: ['piel', 'rutina'] },

        { id: 'embarazo', chip: 'Embarazo y lactancia', re: /embaraz|lactanc|gestan/,
          html: 'Durante el embarazo o la lactancia conviene <b>consultar con tu médico o dermatólogo</b> antes de usar activos. En general se evitan los <b>retinoides</b> (retinol, retinal) y se revisa la concentración de otros ácidos.<br>Limpiar, hidratar y usar <b>protector solar</b> suele ser la base más segura.', sig: ['protector', 'sensible'] },

        { id: 'irritacion', chip: 'Me irrita o me arde', re: /me (irrita|arde|pica|quema|salio|salen)|reaccion|alergi|purga|enroj(ec|ez)|ardor|roncha|se me (puso|irrito)/,
          html: 'Si un producto te <b>arde, pica fuerte o enrojece</b>, suspéndelo, enjuaga con agua fresca y usa solo un hidratante simple unos días.<br>La <b>purga</b> (granitos temporales) solo se da con ácidos o retinoides, en tus zonas de siempre, y pasa en 4 a 6 semanas. Si hay hinchazón, dolor, ronchas o no mejora, consulta con un <b>dermatólogo</b>.', sig: ['parche', 'sensible'] },

        { id: 'parche', chip: 'Prueba de parche', re: /prueba de parche|patch test|probar un producto|producto nuevo|antes de usar/,
          html: 'Antes de usar un producto nuevo, haz una <b>prueba de parche</b>:<ul><li>Aplica un poco en la muñeca o detrás de la oreja.</li><li>Espera 24 a 48 horas.</li><li>Si no hay enrojecimiento, picazón ni ardor, puedes usarlo en el rostro.</li></ul>Introduce <b>un producto nuevo cada 1 o 2 semanas</b> para saber cuál te cae bien.', sig: ['sensible', 'irritacion'] },

        { id: 'piel', chip: 'Cómo saber mi tipo de piel', re: /(como|saber|identificar|reconocer).*(tipo de piel|mi piel)|no se (cual es )?mi (tipo|piel)|que tipo de piel|test de piel/,
          html: 'Prueba simple: lava tu rostro con un limpiador suave, sécalo y <b>no te pongas nada</b> durante 30 minutos. Luego observa:<ul><li><b>Brilla en toda la cara</b> → grasa</li><li><b>Se siente tirante o con descamación</b> → seca</li><li><b>Brilla en frente y nariz</b>, el resto normal o seco → mixta</li><li><b>Cómoda, sin brillo ni tirantez</b> → normal</li><li><b>Se enrojece o arde con facilidad</b> → sensible (puede sumarse a otro tipo)</li></ul>', sig: ['grasa', 'seca', 'mixta', 'sensible'] },

        { id: 'grasa', chip: 'Piel grasa', re: /piel grasa|grasosa|aceitosa|mucho brillo|me brilla|se me engrasa|brillosa/, ctx: { piel: 'grasa' },
          html: 'La piel grasa <b>también necesita hidratación</b>: si la resecas, produce más grasa.<ul><li>Limpia suave 2 veces al día, sin frotar fuerte.</li><li>Elige hidratantes en <b>gel o emulsión ligera</b>.</li><li><b>Niacinamida</b> o un ácido <b>BHA</b> (2 a 3 veces por semana al inicio) ayudan a regular el sebo y los poros.</li><li>Protector solar de textura ligera: es el paso que más cuida tu piel.</li></ul>', sig: ['acne', 'poros', 'rutina'] },

        { id: 'seca', chip: 'Piel seca', re: /piel seca|resequedad|reseca|tirante|descama|deshidratad|se me seca/, ctx: { piel: 'seca' },
          html: 'Para piel seca, la clave es <b>limpiar suave y retener hidratación</b>:<ul><li>Usa limpiadores sin espuma agresiva y agua tibia, no caliente.</li><li><b>Ácido hialurónico</b> sobre la piel aún húmeda, y luego una crema con <b>ceramidas</b> para sellar.</li><li>Exfolia poco: 1 vez por semana o menos.</li><li>Protector solar todos los días.</li></ul>', sig: ['hialuronico', 'rutina', 'protector'] },

        { id: 'mixta', chip: 'Piel mixta', re: /piel mixta|combinada|zona t\b/, ctx: { piel: 'mixta' },
          html: 'En piel mixta se cuida cada zona según lo que pide:<ul><li>Limpieza suave en toda la cara.</li><li>Hidratante <b>ligero</b> en general; un poco más de crema solo en las zonas secas.</li><li>Niacinamida o BHA en la zona T (frente, nariz y mentón).</li><li>Protector solar fluido o en gel.</li></ul>', sig: ['poros', 'rutina', 'protector'] },

        { id: 'sensible', chip: 'Piel sensible', re: /piel sensible|sensibilidad|reactiva|se irrita facil|rosacea|dermatitis|eccema/, ctx: { piel: 'sensible', pref: 'calma' },
          html: 'Con piel sensible, <b>menos es más</b>:<ul><li>Rutina corta: limpiar, hidratar y proteger.</li><li>Busca fórmulas sin fragancia ni alcohol, con <b>centella asiática, pantenol o ceramidas</b>.</li><li>Haz siempre <b>prueba de parche</b> y suma un producto nuevo a la vez.</li><li>Evita exfoliar seguido.</li></ul>Si tienes rosácea, dermatitis o eccema diagnosticados, sigue las indicaciones de tu dermatólogo.', sig: ['parche', 'protector', 'irritacion'] },

        { id: 'normal', chip: 'Piel normal', re: /piel normal/, ctx: { piel: 'normal' },
          html: 'La piel normal se mantiene con <b>constancia</b>: limpiar, hidratar y usar protector solar todos los días. Puedes sumar un antioxidante como <b>vitamina C</b> por la mañana y un hidratante con <b>ácido hialurónico</b>.', sig: ['rutina', 'vitaminac'] },

        { id: 'rutina', chip: 'Cómo armar mi rutina', re: /rutina|paso a paso|por donde empiezo|como empiezo|que pasos/, ctx: { rutina: true },
          html: 'La base es de <b>3 pasos</b>:<ul><li><b>Mañana:</b> limpiar suave → hidratar → <b>protector solar</b>.</li><li><b>Noche:</b> limpiar (doble limpieza si usaste maquillaje o protector) → tratamiento (sérum o activo) → hidratar.</li></ul>Cuando esto ya sea un hábito, puedes sumar un tónico, un sérum o una mascarilla. <b>No necesitas 10 pasos</b> para tener una buena rutina.', sig: ['orden', 'protector', 'cuantos'] },

        { id: 'cuantos', chip: 'Cuántos productos necesito', re: /cuantos (productos|pasos)|muchos productos|minimalista|lo basico|basico/, ctx: { rutina: true },
          html: 'Con <b>limpiador + hidratante + protector solar</b> ya cubres lo esencial. Añade un solo producto de tratamiento según tu necesidad (manchas, acné, hidratación) y espera unas semanas antes de sumar otro.', sig: ['rutina', 'protector'] },

        { id: 'orden', chip: 'En qué orden aplico', re: /orden|que va primero|antes o despues|en que momento|capas/,
          html: 'Aplica de lo <b>más ligero a lo más espeso</b>:<ul><li>Limpiador → tónico o esencia → sérum o ampolla → contorno de ojos → hidratante.</li><li>De día, el <b>protector solar va siempre al final</b>.</li></ul>Espera uno o dos minutos entre capas si sientes que se pilla o se hace "bolitas".', sig: ['rutina', 'protector'] },

        { id: 'protector', chip: 'Cómo usar protector solar', re: /protector|bloqueador|solar|spf|filtro solar|sunscreen/, ctx: { cat: 'protector' },
          html: 'El protector solar es <b>el paso que más cuida tu piel</b> (manchas, envejecimiento y salud):<ul><li>Usa <b>SPF 30 a 50</b> todos los días, incluso nublado o dentro de casa cerca de ventanas.</li><li>Cantidad: <b>dos dedos</b> llenos para rostro y cuello.</li><li>Va como <b>último paso</b> de la mañana.</li><li>Reaplica <b>cada 2 horas</b> si estás al sol; de noche, retíralo con una buena limpieza.</li></ul>', sig: ['manchas', 'doblelimpieza', 'rutina'] },

        { id: 'doblelimpieza', chip: 'Qué es la doble limpieza', re: /doble limpieza|aceite limpiador|desmaquill|limpiar bien|como limpio|limpieza/, ctx: { cat: 'limpiador' },
          html: 'La <b>doble limpieza</b> son dos pasos de noche: primero un <b>aceite o bálsamo</b> que disuelve maquillaje y protector solar, y luego un limpiador en <b>espuma o gel</b> para limpiar la piel.<br>Solo hace falta si usaste maquillaje o protector; en piel muy seca o sensible puedes hacerla pocas veces.', sig: ['protector', 'rutina'] },

        { id: 'acne', chip: 'Tengo acné', re: /acne|granos|espinillas|barros|puntos negros|comedon|imperfecciones/, ctx: { pref: 'acne' },
          html: 'Para el acné leve o los granitos:<ul><li><b>No los revientes</b>: aumenta la inflamación y deja marcas.</li><li>Limpia suave, 2 veces al día; no frotes ni seques de más.</li><li><b>Ácido salicílico (BHA)</b>, <b>niacinamida</b> o <b>centella</b> pueden ayudar. Empieza poco a poco.</li><li>Hidrata y usa protector solar sin aceite.</li><li>Los cambios llegan en <b>6 a 8 semanas</b>: sé constante.</li></ul>Si tienes granos dolorosos, quistes, cicatrices o no mejoras, consulta con un <b>dermatólogo</b>.', sig: ['grasa', 'manchas', 'irritacion'] },

        { id: 'manchas', chip: 'Tengo manchas', re: /mancha|hiperpigment|melasma|tono desigual|opaca|aclarar/, ctx: { pref: 'manchas' },
          html: 'Para manchas y tono desigual:<ul><li>El <b>protector solar diario</b> es lo más importante; sin él, las manchas vuelven.</li><li>Ingredientes que ayudan: <b>vitamina C, niacinamida, arbutina, ácido tranexámico</b>.</li><li>Los resultados toman <b>8 a 12 semanas</b>.</li><li>No frotes ni exfolies de más: irrita y mancha más.</li></ul>Si una mancha cambia de forma, color o sangra, ve a un dermatólogo.', sig: ['protector', 'vitaminac', 'niacinamida'] },

        { id: 'poros', chip: 'Poros dilatados', re: /poros|textura|piel rugosa/, ctx: { pref: 'poros' },
          html: 'Los poros <b>no se cierran</b>, pero se pueden ver menos:<ul><li>Limpieza suave y constante.</li><li><b>BHA</b> 2 a 3 veces por semana y <b>niacinamida</b> ayudan a mantenerlos limpios.</li><li>Protector solar y buena hidratación: la piel deshidratada los marca más.</li><li>Evita pellizcar o usar tiras con frecuencia.</li></ul>', sig: ['acne', 'grasa', 'niacinamida'] },

        { id: 'arrugas', chip: 'Líneas de expresión', re: /arruga|lineas? de expres|antiedad|anti edad|envejec|flacidez|firmeza|colageno/, ctx: { pref: 'arrugas' },
          html: 'Para prevenir y suavizar líneas de expresión:<ul><li><b>Protector solar todos los días</b>: es lo que más frena el envejecimiento.</li><li><b>Retinol</b> de noche (de forma gradual) y <b>péptidos</b> pueden ayudar.</li><li>Hidratación constante y buen descanso.</li></ul>', sig: ['retinol', 'protector'] },

        { id: 'retinol', chip: 'Cómo usar retinol', re: /retinol|retinal|retinoide|tretinoina/,
          html: 'El <b>retinol</b> se usa <b>solo de noche</b> y con calma:<ul><li>Empieza <b>2 noches por semana</b> con una cantidad del tamaño de una arveja.</li><li>Sube la frecuencia poco a poco según tolerancia.</li><li>Usa hidratante después y <b>protector solar de día</b>.</li><li>No lo mezcles la misma noche con ácidos exfoliantes al inicio.</li><li>Evítalo en embarazo y lactancia.</li></ul>Los resultados se notan desde los <b>3 meses</b>.', sig: ['mezclas', 'protector', 'embarazo'] },

        { id: 'vitaminac', chip: 'Vitamina C', re: /vitamina c|acido ascorbico|antioxidante/,
          html: 'La <b>vitamina C</b> es un antioxidante que ayuda con luminosidad y manchas.<ul><li>Úsala <b>por la mañana</b>, antes del protector solar.</li><li>Puede picar un poco al inicio; empieza día por medio.</li><li>Guárdala lejos de la luz y el calor: si se oscurece mucho, ya se oxidó.</li></ul>', sig: ['manchas', 'mezclas', 'protector'] },

        { id: 'niacinamida', chip: 'Niacinamida', re: /niacinamida/,
          html: 'La <b>niacinamida</b> es muy versátil: ayuda con poros, grasa, manchas y fortalece la barrera de la piel. Se tolera bien y combina con casi todo. Empieza con concentraciones de <b>2 a 5 %</b> y úsala mañana o noche.', sig: ['manchas', 'poros', 'mezclas'] },

        { id: 'hialuronico', chip: 'Ácido hialurónico', re: /hialuronic|hialuronico/,
          html: 'El <b>ácido hialurónico</b> atrae agua a la piel. Aplícalo sobre la <b>piel húmeda</b> y sella con una crema; si lo usas sobre piel muy seca, puede resecar más.', sig: ['seca', 'orden'] },

        { id: 'exfoliacion', chip: 'Cómo exfoliar', re: /exfoli|peeling|acido glicolico|aha|bha|salicilico/,
          html: 'Exfolia <b>1 a 2 veces por semana</b>, no más:<ul><li><b>AHA</b> (glicólico, láctico) para textura y opacidad.</li><li><b>BHA</b> (salicílico) para poros y piel grasa.</li><li>No lo uses si la piel está irritada o quemada por el sol.</li><li>Al día siguiente, protector solar sin falta.</li></ul>', sig: ['mezclas', 'protector'] },

        { id: 'mezclas', chip: 'Qué no mezclar', re: /mezclar|combinar|juntos|a la vez|incompatib|se puede usar/,
          html: 'Reglas simples para no irritar tu piel:<ul><li>No uses <b>retinol y ácidos exfoliantes la misma noche</b> al inicio.</li><li>Pon la <b>vitamina C en la mañana</b> y el retinol en la noche.</li><li><b>Niacinamida</b> y ácido hialurónico combinan con casi todo.</li><li>Prueba <b>un producto nuevo a la vez</b>.</li></ul>', sig: ['retinol', 'vitaminac', 'parche'] },

        { id: 'resultados', chip: 'Cuánto tardan los resultados', re: /cuanto (tarda|demora|tiempo)|cuando (veo|se nota)|resultados/,
          html: 'Cada necesidad tiene su tiempo:<ul><li>Hidratación: <b>1 a 2 semanas</b>.</li><li>Acné: <b>6 a 8 semanas</b>.</li><li>Manchas: <b>8 a 12 semanas</b>.</li><li>Retinol y líneas de expresión: <b>3 meses o más</b>.</li></ul>La constancia pesa más que usar muchos productos.', sig: ['acne', 'manchas', 'rutina'] },

        { id: 'mascarillas', chip: 'Mascarillas y parches', re: /mascarilla|mask|parche|patch|sheet/,
          html: 'Las mascarillas son un extra, no un paso diario: úsalas <b>1 a 3 veces por semana</b> sobre la piel limpia, según lo que necesites (hidratar, calmar, limpiar). Los parches para granitos ayudan a protegerlos y a evitar que los toques.', sig: ['rutina', 'acne'] },

        { id: 'ojos', chip: 'Ojeras y contorno de ojos', re: /ojera|contorno|bolsas|ojos/, ctx: { pref: 'ojeras' },
          html: 'Las ojeras tienen varias causas: <b>genética, falta de sueño, hidratación y sol</b>. Un contorno de ojos hidratante, protector solar y dormir bien ayudan a verlas mejor, pero no desaparecen del todo si son hereditarias. Si cambian de forma repentina, consulta a un médico.', sig: ['protector', 'rutina'] },

        { id: 'kbeauty', chip: 'Qué es K-beauty', re: /k-?beauty|coreano|glass skin|piel de cristal|10 pasos/,
          html: 'La <b>K-beauty</b> prioriza la <b>constancia, la hidratación y el protector solar</b>. Los famosos "10 pasos" son opcionales: lo esencial es limpiar bien, hidratar y proteger. El resto se añade según lo que tu piel necesite.', sig: ['rutina', 'cuantos'] }
    ];

    const porTema = id => KB.find(k => k.id === id);

    /* Todos los temas que coinciden con el mensaje, en orden de prioridad */

    const temasDe = mensaje => {
        const t = norm(mensaje);
        return KB.filter(k => k.re.test(t));
    };

    let ultimoTema = null;


    /* ---------- INTERFAZ ---------- */

    const ICONO = {
        cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        reiniciar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
        enviar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>'
    };

    function construir() {

        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = url('bri-chat.css');
        document.head.appendChild(css);

        const root = document.createElement('div');
        root.className = 'brc-root';

        root.innerHTML = `
            <button type="button" class="brc-fab" id="brc-fab" aria-label="Abrir chat con ${CFG.NOMBRE}, asesora de cuidado de la piel" aria-expanded="false">
                <span class="brc-avatar">${cara()}<i class="brc-dot"></i></span><span class="brc-fab-t"><b>${CFG.NOMBRE}</b><small>Te ayuda con tu piel</small></span>
            </button>
            <div class="brc-nudge" id="brc-nudge" hidden>
                <button type="button" aria-label="Cerrar aviso" id="brc-nudge-x">&times;</button>
                Hola, soy <b>${CFG.NOMBRE}</b>. ¿Tienes dudas sobre el cuidado de tu piel? Te ayudo, sin compromiso.
            </div>
            <section class="brc-panel" id="brc-panel" role="dialog" aria-label="Chat con ${CFG.NOMBRE}, asesora de cuidado de la piel" hidden>
                <header class="brc-head">
                    <span class="brc-avatar">${cara()}<i class="brc-dot"></i></span>
                    <div class="brc-head-t"><strong>${CFG.NOMBRE}</strong><span>Asesora de cuidado de la piel</span></div>
                    <button type="button" class="brc-icon-btn" id="brc-reset" aria-label="Empezar de nuevo" title="Empezar de nuevo">${ICONO.reiniciar}</button>
                    <button type="button" class="brc-icon-btn" id="brc-close" aria-label="Cerrar chat">${ICONO.cerrar}</button>
                </header>
                <div class="brc-log" id="brc-log" role="log" aria-live="polite"></div>
                <div class="brc-chips" id="brc-chips"></div>
                <form class="brc-form" id="brc-form" autocomplete="off">
                    <input type="text" id="brc-input" placeholder="Escribe tu duda sobre tu piel…" maxlength="240" aria-label="Escribe tu mensaje">
                    <button type="submit" aria-label="Enviar">${ICONO.enviar}</button>
                </form>
                <p class="brc-note">${CFG.NOMBRE} es una asistente virtual: da orientación general y no reemplaza a un dermatólogo.</p>
            </section>`;

        document.body.appendChild(root);

        el.root = root;
        el.fab = root.querySelector('#brc-fab');
        el.nudge = root.querySelector('#brc-nudge');
        el.panel = root.querySelector('#brc-panel');
        el.log = root.querySelector('#brc-log');
        el.chips = root.querySelector('#brc-chips');
        el.form = root.querySelector('#brc-form');
        el.input = root.querySelector('#brc-input');
    }

    function bajar() {
        el.log.scrollTop = el.log.scrollHeight;
    }

    const limpio = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    function mensaje(quien, html) {

        const m = document.createElement('div');
        m.className = 'brc-msg ' + quien;
        m.innerHTML = quien === 'bot'
            ? `<span class="brc-avatar brc-mini">${cara()}</span><div class="brc-bubble">${html}</div>`
            : `<div class="brc-bubble">${html}</div>`;
        el.log.appendChild(m);
        bajar();

        if (quien === 'bot') historial.push({ role: 'assistant', content: limpio(html) });

        return m;
    }

    function tarjetas(items, c) {

        const wrap = document.createElement('div');
        wrap.className = 'brc-cards';

        wrap.innerHTML = items.map(it => {

            const p = it.producto || it;
            const agotado = p.stock <= 0;
            const wa = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent('Hola, quiero consultar por: ' + p.name)}`;

            return `
                ${it.paso ? `<p class="brc-step">${esc(it.paso.etiqueta)}</p>` : ''}
                <article class="brc-card">
                    <img src="${esc(foto(p))}" alt="" loading="lazy" referrerpolicy="no-referrer">
                    <div>
                        <small>${esc(p.brand || p.category)}</small>
                        <strong>${esc(p.name)}</strong>
                        <span class="brc-pr">${money(p.price)}${p.sale ? `<s>${money(p.regular)}</s>` : ''}</span>
                        ${porQue(p, c) ? `<p class="brc-why">${esc(porQue(p, c))}</p>` : ''}
                    </div>
                    <div class="brc-acts">
                        <a class="brc-primary" href="${esc(url('producto.html?id=' + encodeURIComponent(p.id)))}">Ver producto</a>
                        <button type="button" data-add="${esc(p.id)}"${agotado ? ' disabled' : ''}>${agotado ? 'Agotado' : 'Agregar'}</button>
                        <a class="brc-wa" href="${wa}" target="_blank" rel="noopener">Consultar</a>
                    </div>
                </article>`;
        }).join('');

        const m = document.createElement('div');
        m.className = 'brc-msg bot brc-solo';
        m.appendChild(wrap);
        el.log.appendChild(m);
        bajar();
    }

    /* Atajos: texto simple, o { t: texto, kb: tema } / { t, productos: true } */

    function atajos(lista) {

        el.chips.innerHTML = lista.map(x => {
            const it = typeof x === 'string' ? { t: x } : x;
            return `<button type="button" data-say="${esc(it.t)}"${it.kb ? ` data-kb="${esc(it.kb)}"` : ''}${it.productos ? ' data-productos="1"' : ''}>${esc(it.t)}</button>`;
        }).join('');
    }

    const ATAJOS_INICIO = [
        { t: 'Cómo saber mi tipo de piel', kb: 'piel' },
        { t: 'Cómo armar mi rutina', kb: 'rutina' },
        { t: 'Cómo usar protector solar', kb: 'protector' },
        { t: 'Tengo acné', kb: 'acne' },
        { t: 'Tengo manchas', kb: 'manchas' },
        { t: 'Piel sensible', kb: 'sensible' }
    ];

    function atajosDe(tema, otros = []) {

        const lista = [];

        if (tema && (tema.ctx || tema.id)) lista.push({ t: 'Ver productos para esto', productos: true });

        [...(tema ? tema.sig : []), ...otros].forEach(id => {
            const k = porTema(id);
            if (k && k !== tema && !lista.some(x => x.kb === id)) lista.push({ t: k.chip, kb: id });
        });

        return lista.slice(0, 5);
    }

    function escribiendo(on) {

        const previo = el.log.querySelector('.brc-typing-msg');
        if (previo) previo.remove();

        if (!on) return;

        const m = document.createElement('div');
        m.className = 'brc-msg bot brc-typing-msg';
        m.innerHTML = `<span class="brc-avatar brc-mini">${cara()}</span><div class="brc-bubble brc-typing" aria-label="${CFG.NOMBRE} está escribiendo"><i></i><i></i><i></i></div>`;
        el.log.appendChild(m);
        bajar();
    }


    /* ---------- RESPUESTAS ---------- */

    const saludo = () => `Hola, soy <b>${CFG.NOMBRE}</b>. Estoy aquí para <b>ayudarte a cuidar tu piel</b>: resuelvo dudas, te explico ingredientes y te oriento paso a paso, aunque no compres nada.<br>¿Qué te gustaría saber?`;

    function intro() {

        const d = document.createElement('div');
        d.className = 'brc-intro';
        d.innerHTML = `<span class="brc-avatar brc-big">${cara()}</span><strong>${CFG.NOMBRE}</strong><span>Asesora virtual de cuidado de la piel</span>`;
        el.log.appendChild(d);
    }

    function empezar() {

        el.log.innerHTML = '';
        historial.length = 0;
        ultimoTema = null;
        ctx = { piel: '', pref: '', cat: '', marca: '', max: 0, ofertas: false, offset: 0 };

        intro();
        mensaje('bot', saludo());
        atajos(ATAJOS_INICIO);
    }

    function contacto() {

        mensaje('bot', 'Si prefieres hablar con una persona del equipo, te atienden por WhatsApp:');

        const m = document.createElement('div');
        m.className = 'brc-msg bot brc-solo';
        m.innerHTML = `<div class="brc-cards"><div class="brc-acts"><a class="brc-wa" href="https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent('Hola, necesito ayuda con el cuidado de mi piel')}" target="_blank" rel="noopener">Abrir WhatsApp</a></div></div>`;
        el.log.appendChild(m);
        bajar();
    }

    function responderTema(tema, otros = []) {

        ultimoTema = tema;

        if (tema.ctx) ctx = { ...ctx, ...tema.ctx, offset: 0 };

        mensaje('bot', tema.html + (tema.id === 'quien' ? '' : '<br><small>Es orientación general; si algo te preocupa, consulta con un dermatólogo.</small>'));

        atajos(atajosDe(tema, otros));
    }

    /* Productos de la tienda: solo cuando la persona los pide */

    function mostrarProductos(c, pidioMas) {

        if (c.rutina && !c.cat) {
            const pasos = rutina(c);
            if (!pasos.length) return sinResultados();
            const total = pasos.reduce((s, x) => s + x.producto.price, 0);
            mensaje('bot', `Estas opciones de la tienda cubren los pasos de la rutina${c.piel ? ' para <b>' + esc(NOMBRE_PIEL[c.piel]) + '</b>' : ''} (aprox. <b>${money(total)}</b>). No tienes que comprarlas todas: puedes empezar por limpiador, hidratante y protector.`);
            tarjetas(pasos, c);
            atajos([{ t: 'Ver otras opciones', productos: true }, { t: 'Hablar por WhatsApp' }]);
            return;
        }

        if (!hayCriterios(c)) {
            mensaje('bot', 'Para recomendarte algo que de verdad te sirva, cuéntame tu <b>tipo de piel</b> o qué quieres mejorar.');
            atajos(ATAJOS_INICIO);
            return;
        }

        const offset = pidioMas ? c.offset : 0;
        const lista = recomendar(c, 3, offset);

        if (!lista.length) {
            if (pidioMas) {
                mensaje('bot', 'Esas fueron todas las opciones que encontré con ese enfoque.');
                atajos([{ t: 'Hablar por WhatsApp' }, { t: 'Empezar de nuevo' }]);
                return;
            }
            return sinResultados();
        }

        const que = descripcionCriterios(c);

        mensaje('bot', pidioMas ? 'Otras opciones de la tienda:' : `Para <b>${esc(que)}</b>, estas opciones de la tienda podrían servirte. Elige la que se ajuste a tu piel y a tu presupuesto; no necesitas todo.`);

        tarjetas(lista, c);

        c.offset = offset + lista.length;

        atajos([{ t: 'Ver otras opciones', productos: true }, ...(ultimoTema ? atajosDe(ultimoTema).filter(x => !x.productos).slice(0, 2) : [])]);
    }

    function sinResultados() {

        mensaje('bot', 'No encontré algo exacto con ese enfoque en la tienda, pero puedo orientarte con consejos o conectarte con una asesora por WhatsApp.');
        atajos([...ATAJOS_INICIO.slice(0, 3), { t: 'Hablar por WhatsApp' }]);
    }

    function noEntendi() {

        mensaje('bot', 'No estoy segura de haberte entendido. Puedo ayudarte con temas como <b>tipo de piel, rutina, protector solar, acné, manchas, ingredientes</b> y más. ¿Cuál te interesa?');
        atajos(ATAJOS_INICIO);
    }


    /* ---------- IA OPCIONAL ---------- */

    async function respuestaIA(texto0, nuevoCtx) {

        const candidatos = recomendar(nuevoCtx, 8);

        const lista = (candidatos.length ? candidatos : destacados(8)).map(p => ({
            id: String(p.id), nombre: p.name, marca: p.brand, categoria: p.category, precio: p.price,
            piel: (p.skin || []).join('/'), para: p.concern || '', stock: p.stock > 0
        }));

        const cuerpo = {
            model: CFG.MODELO,
            messages: [
                { role: 'system', content: `Eres ${CFG.NOMBRE}, asesora virtual de cuidado de la piel de SkinBri Shop (Perú). Tu prioridad es AYUDAR y EDUCAR, no vender. Hablas en español cercano, amable y claro (máximo 110 palabras). Das orientación general sobre rutinas, ingredientes, hábitos y dudas de piel. No diagnosticas ni recetas medicamentos; ante señales serias (dolor, infección, quistes, lunares que cambian, embarazo) recomiendas ver a un dermatólogo o médico. Eres una IA y lo dices si te lo preguntan. Solo menciona productos de la lista cuando la persona los pida o cuando realmente ayuden, y nunca insistas en comprar; si mencionas alguno, usa su id. Si falta un dato clave, haz UNA sola pregunta. Responde SOLO JSON: {"reply":"texto","ids":[]} con máximo 3 ids (normalmente vacío).` },
                ...historial.slice(-8),
                { role: 'user', content: JSON.stringify({ mensaje: texto0, contexto: nuevoCtx, productos_de_la_tienda: lista }) }
            ],
            temperature: .5,
            response_format: { type: 'json_object' }
        };

        const headers = { 'Content-Type': 'application/json' };

        if (!CFG.ENDPOINT) headers.Authorization = 'Bearer ' + clave();

        const res = await fetch(CFG.ENDPOINT || GROQ_URL, { method: 'POST', headers, body: JSON.stringify(cuerpo) });

        if (!res.ok) throw new Error('IA ' + res.status);

        const data = await res.json();

        const out = JSON.parse(data.choices[0].message.content);

        const productos = (out.ids || []).map(id => porId.get(String(id))).filter(Boolean).slice(0, 3);

        return { reply: String(out.reply || '').slice(0, 800), productos };
    }


    /* ---------- FLUJO ---------- */

    const PIDE_PRODUCTOS = /recomiend|recomendac|productos?\b|que (uso|compro|me llevo|me sirve|me conviene)|cual (compro|me llevo|uso|me conviene)|comprar|precio|cuanto (cuesta|sale|vale)|tienes|tienen|venden|oferta|descuento|promo|marcas?\b|barato|economic/;

    async function enviar(textoUsuario, opciones = {}) {

        const texto0 = String(textoUsuario || '').trim();

        if (!texto0 || ocupado) return;

        ocupado = true;
        el.chips.innerHTML = '';

        if (/^empezar de nuevo$/i.test(texto0)) { ocupado = false; return empezar(); }

        mensaje('me', esc(texto0));
        historial.push({ role: 'user', content: texto0 });

        escribiendo(true);

        await cargarCatalogo();

        const t = norm(texto0);

        try {

            await sleep(420);

            /* 1. Atajo con tema directo */

            if (opciones.kb) {
                escribiendo(false);
                return responderTema(porTema(opciones.kb));
            }

            /* 2. "Ver productos para esto" / "ver otras opciones" */

            const mas = /otras opciones|ver mas|mas opciones/.test(t);

            if (opciones.productos || mas) {
                escribiendo(false);
                if (!mas) ctx = { ...ctx, offset: 0 };
                return mostrarProductos(ctx, mas);
            }

            /* 3. Contacto y envíos */

            if (/eres (real|humana|una persona|una ia|un robot)|quien eres/.test(t)) {
                escribiendo(false);
                return responderTema(porTema('quien'));
            }

            if (/humano|persona|asesora?\b|whatsapp|hablar con|llamar|contacto/.test(t) && !/consejo|duda/.test(t)) {
                escribiendo(false);
                return contacto();
            }

            if (/envio|delivery|provincia|entrega|despacho|llegan/.test(t)) {
                escribiendo(false);
                mensaje('bot', `Hacemos <b>envíos a otras ciudades</b> y coordinamos la entrega contigo por WhatsApp. El envío es <b>gratis desde ${money(CFG.envioGratis)}</b> en compras.`);
                return contacto();
            }

            const pideProductos = PIDE_PRODUCTOS.test(t);

            /* 4. Conversación con IA (si está configurada) */

            if (hayIA() && !pideProductos) {
                try {
                    const nuevoCtx = { ...entender(texto0, ctx), offset: 0 };
                    const r = await respuestaIA(texto0, nuevoCtx);
                    escribiendo(false);
                    ctx = nuevoCtx;
                    if (r.reply) mensaje('bot', esc(r.reply));
                    if (r.productos.length) tarjetas(r.productos, nuevoCtx);
                    atajos([{ t: 'Ver productos para esto', productos: true }, ...ATAJOS_INICIO.slice(0, 3)]);
                    return;
                } catch (e) {
                    console.warn('[Vriana] La IA no respondió, uso la base de consejos:', e.message);
                }
            }

            /* 5. La persona pide productos */

            if (pideProductos) {
                escribiendo(false);
                ctx = { ...entender(texto0, ctx), offset: 0, rutina: /rutina/.test(t) || (ctx.rutina && !/protector|bloqueador|limpiad|serum|crema|tonic/.test(t)) };
                return mostrarProductos(ctx, false);
            }

            /* 6. Consejos de la base */

            const temas = temasDe(texto0);

            escribiendo(false);

            if (temas.length) {
                const [primero, ...resto] = temas;
                return responderTema(primero, resto.map(x => x.id));
            }

            if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|hi)\b/.test(t)) {
                mensaje('bot', saludo());
                return atajos(ATAJOS_INICIO);
            }

            if (/^(muchas )?(gracias|genial|perfecto|listo|ok)\b/.test(t)) {
                mensaje('bot', 'Con mucho gusto. Si te surge otra duda sobre tu piel, aquí estoy.');
                return atajos(ATAJOS_INICIO);
            }

            noEntendi();

        } finally {
            escribiendo(false);
            ocupado = false;
            el.input.focus();
        }
    }


    /* ---------- ABRIR / CERRAR ---------- */

    function abrir(texto0) {

        abierto = true;
        el.panel.hidden = false;
        el.fab.hidden = true;
        el.nudge.hidden = true;
        el.fab.setAttribute('aria-expanded', 'true');

        try { sessionStorage.setItem('brc-nudge', '1'); } catch (e) {}

        if (!el.log.children.length) empezar();

        cargarCatalogo();

        el.input.focus();

        if (texto0) enviar(texto0);
    }

    function cerrar() {

        abierto = false;
        el.panel.hidden = true;
        el.fab.hidden = false;
        el.fab.setAttribute('aria-expanded', 'false');
        el.fab.focus();
    }

    function eventos() {

        el.fab.addEventListener('click', () => abrir());
        el.nudge.addEventListener('click', e => { if (!e.target.closest('#brc-nudge-x')) abrir(); else el.nudge.hidden = true; });
        el.root.querySelector('#brc-close').addEventListener('click', cerrar);
        el.root.querySelector('#brc-reset').addEventListener('click', empezar);

        el.form.addEventListener('submit', e => {
            e.preventDefault();
            const t = el.input.value;
            el.input.value = '';
            enviar(t);
        });

        el.chips.addEventListener('click', e => {

            const b = e.target.closest('[data-say]');

            if (!b) return;

            const dice = b.dataset.say;

            if (dice === 'Hablar por WhatsApp') return enviar('hablar con una persona');

            enviar(dice, { kb: b.dataset.kb || '', productos: !!b.dataset.productos });
        });

        el.log.addEventListener('click', e => {

            const add = e.target.closest('[data-add]');

            if (!add) return;

            const p = porId.get(String(add.dataset.add));

            if (p && window.Tienda && window.Tienda.addToCart(p)) {
                add.textContent = '✓ Agregado';
                add.classList.add('is-added');
                setTimeout(() => { add.textContent = 'Agregar'; add.classList.remove('is-added'); }, 1500);
            }
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && abierto) cerrar();
        });

        /* Cualquier botón con data-bri-open abre el chat (ej. en el inicio) */

        document.addEventListener('click', e => {
            const b = e.target.closest('[data-bri-open]');
            if (!b) return;
            e.preventDefault();
            abrir(b.dataset.briOpen || '');
        });
    }

    function invitar() {

        let visto = false;

        try { visto = sessionStorage.getItem('brc-nudge') === '1'; } catch (e) {}

        if (visto) return;

        setTimeout(() => {
            if (!abierto) el.nudge.hidden = false;
        }, 6000);

        setTimeout(() => { el.nudge.hidden = true; }, 22000);
    }


    /* ---------- ARRANQUE ---------- */

    function iniciar() {

        construir();
        eventos();
        invitar();

        window.BriChat = window.Vriana = { abrir, cerrar, enviar };
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
    else iniciar();

})();