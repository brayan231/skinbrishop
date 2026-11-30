// ventas-mejoras.js — mejoras de la pantalla de Ventas (no reemplaza script.js).
// Cárgalo con <script src="ventas-mejoras.js"></script> DESPUÉS de script.js en el index.html.
// Para quitarlo, borra esa línea y listo.
(() => {
    const $ = (id) => document.getElementById(id);
    const fmt = (n) => 'S/ ' + (Number(n) || 0).toFixed(2);

    /* 1. Teclado correcto en los campos de monto/cantidad */
    const setKeyboards = () => {
        document.querySelectorAll('#sales-section input[type="number"]').forEach((el) => {
            if (el.hasAttribute('inputmode')) return;
            el.setAttribute('inputmode', el.step && el.step !== '1' ? 'decimal' : 'numeric');
        });
    };
    setKeyboards();

    /* 2. Barra fija de cobro (total + botón) */
    const bar = document.createElement('div');
    bar.className = 'vsb-paybar';
    bar.hidden = true;
    bar.innerHTML = '<div class="vsb-paybar-total"><span>Total a cobrar</span><b id="vsbPaybarTotal">S/ 0.00</b></div>' +
        '<button type="button" class="btn btn-success" id="vsbPaybarBtn"><i class="fas fa-check-circle"></i> Completar venta</button>';
    document.body.appendChild(bar);
    bar.querySelector('#vsbPaybarBtn').addEventListener('click', () => window.completeSale && window.completeSale());

    const placeBar = () => {
        const main = document.querySelector('.main-content');
        const left = main && window.innerWidth > 1024 ? Math.round(main.getBoundingClientRect().left) : 0;
        bar.style.setProperty('--pb-left', left + 'px');
    };
    const syncBar = () => {
        const sec = $('sales-section');
        const total = parseFloat(($('sale-total') || {}).textContent) || 0;
        $('vsbPaybarTotal').textContent = fmt(total);
        bar.hidden = !sec || sec.classList.contains('hidden') || total <= 0;
        placeBar();
    };
    addEventListener('resize', syncBar);
    const watch = (el, opts) => el && new MutationObserver(syncBar).observe(el, opts);
    watch($('sale-total'), { childList: true, characterData: true, subtree: true });
    watch($('sales-section'), { attributes: true, attributeFilter: ['class'] });
    syncBar();

    /* 3. completeSale: evitar doble clic mientras guarda */
    const install = () => {
        const original = window.completeSale;
        if (typeof original !== 'function' || original.__vsbWrapped) return !!(original && original.__vsbWrapped);

        let busy = false;
        const setBusy = (on) => {
            busy = on;
            [$('complete-sale-btn'), $('vsbPaybarBtn')].forEach((b) => { if (b) b.disabled = on; });
            const pb = $('vsbPaybarBtn');
            if (pb) pb.innerHTML = on
                ? '<i class="fas fa-spinner fa-spin"></i> Guardando…'
                : '<i class="fas fa-check-circle"></i> Completar venta';
        };

        // La validación del pago ya vive dentro de completeSale() y corre ANTES de tocar el stock
        const safe = async function (...args) {
            if (busy) return;
            setBusy(true);
            try { return await original.apply(this, args); }
            finally { setBusy(false); syncBar(); }
        };
        safe.__vsbWrapped = true;
        window.completeSale = safe;
        return true;
    };

    // Esperamos a que exista completeSale (script.js puede cargarse después del login)
    let tries = 0;
    const timer = setInterval(() => {
        setKeyboards();
        if (install() || ++tries > 200) clearInterval(timer);
    }, 150);
    // El sistema recién carga al iniciar sesión: se instala también en ese momento
    addEventListener('vsb-ready', () => { setKeyboards(); install(); syncBar(); });
})();