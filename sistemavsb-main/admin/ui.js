// Comportamiento de la interfaz: tema, menú móvil, resumen del día y atajos.
// No toca datos: solo lee lo que script.js ya escribe en pantalla.
(() => {
    const root = document.documentElement;
    const $ = (id) => document.getElementById(id);
    const navLink = (section) => document.querySelector(`.nav-link[data-section="${section}"]`);
    const goTo = (section) => {
        navLink(section)?.click();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    /* ---------- Gráficos: tipografía y colores según el tema ---------- */
    const chartTheme = () => {
        if (!window.Chart) return;
        const dark = root.dataset.theme === 'dark';
        Chart.defaults.font.family = "'Hanken Grotesk', system-ui, sans-serif";
        Chart.defaults.color = dark ? '#8FA196' : '#6B7D73';
        Chart.defaults.borderColor = dark ? '#26332D' : '#E3EBE6';
    };
    chartTheme();

    /* ---------- Modo claro / oscuro ---------- */
    const themeIcon = () => {
        const b = $('themeToggle');
        if (b) b.innerHTML = `<i class="fas fa-${root.dataset.theme === 'dark' ? 'sun' : 'moon'}"></i>`;
    };
    themeIcon();
    $('themeToggle')?.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('vsb-theme', root.dataset.theme); } catch (e) { /* sin localStorage */ }
        themeIcon();
        chartTheme();
    });

    /* ---------- Recordar en qué sección estabas ---------- */
    document.addEventListener('click', (e) => {
        const l = e.target.closest('.nav-link[data-section]');
        if (l) try { localStorage.setItem('vsb-section', l.dataset.section); } catch (x) { /* sin localStorage */ }
    });
    addEventListener('vsb-ready', () => setTimeout(() => {
        let s;
        try { s = localStorage.getItem('vsb-section'); } catch (e) { /* sin localStorage */ }
        if (s && s !== 'dashboard') navLink(s)?.click();
    }, 400));

    /* ---------- Pendientes en el título de la pestaña ---------- */
    const baseTitle = document.title;
    const badges = ['pending-sales-badge', 'shipping-badge'].map($).filter(Boolean);
    const updateTitle = () => {
        const n = badges.reduce((sum, b) => sum + (parseInt(b.textContent) || 0), 0);
        document.title = n ? `(${n}) ${baseTitle}` : baseTitle;
    };
    badges.forEach((b) => new MutationObserver(updateTitle).observe(b, { childList: true, characterData: true, subtree: true }));
    updateTitle();

    /* ---------- Aviso sin internet ---------- */
    const updateNet = () => { const b = $('offlineBanner'); if (b) b.hidden = navigator.onLine; };
    addEventListener('online', updateNet);
    addEventListener('offline', updateNet);
    updateNet();

    /* ---------- Barra inferior en celular ---------- */
    const tabs = [
        ['dashboard', 'fa-house', 'Inicio'],
        ['sales', 'fa-cash-register', 'Vender'],
        ['pending-sales', 'fa-clock', 'Pendientes'],
        ['shipping', 'fa-truck-fast', 'Envíos'],
        ['clients', 'fa-users', 'Clientes']
    ];
    const bar = document.createElement('nav');
    bar.className = 'vsb-tabbar';
    bar.setAttribute('aria-label', 'Navegación rápida');
    bar.innerHTML = tabs.map(([s, icon, label]) =>
        `<button type="button" class="vsb-tab" data-tab="${s}"><i class="fas ${icon}"></i>${label}${s === 'pending-sales' || s === 'shipping' ? '<em hidden></em>' : ''}</button>`
    ).join('');
    document.body.appendChild(bar);
    bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (b) goTo(b.dataset.tab);
    });
    const syncTabbar = () => {
        const active = document.querySelector('.nav-link.active')?.dataset.section;
        bar.querySelectorAll('.vsb-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === active));
        [['pending-sales', 'pending-sales-badge'], ['shipping', 'shipping-badge']].forEach(([s, id]) => {
            const n = parseInt($(id)?.textContent) || 0;
            const em = bar.querySelector(`[data-tab="${s}"] em`);
            if (em) { em.textContent = n; em.hidden = !n; }
        });
    };
    const tabObserver = new MutationObserver(syncTabbar);
    document.querySelectorAll('.nav-link, .pending-badge, .shipping-badge').forEach((el) =>
        tabObserver.observe(el, { attributes: true, childList: true, characterData: true, subtree: true }));
    syncTabbar();

    /* ---------- En Ventas: "/" va al buscador de productos, Esc lo limpia ---------- */
    document.addEventListener('keydown', (e) => {
        const box = $('product-search-input');
        if (!box || $('sales-section')?.classList.contains('hidden')) return;
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (e.key === '/' && !typing) { e.preventDefault(); box.focus(); box.select(); }
        if (e.key === 'Escape' && document.activeElement === box) {
            box.value = '';
            box.dispatchEvent(new Event('input', { bubbles: true }));
            box.blur();
        }
    });

    /* ---------- Dashboard: frase del día y pendientes ---------- */
    const dateEl = $('todayDate');
    if (dateEl) {
        const d = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
        dateEl.textContent = d.charAt(0).toUpperCase() + d.slice(1);
    }

    const line = $('todayLine');
    const renderToday = () => {
        if (!line) return;
        const n = parseInt($('today-sales')?.textContent) || 0;
        const revenue = $('monthly-revenue')?.textContent.trim() || 'S/ 0.00';
        line.textContent = n === 0
            ? `Hoy todavía no hay ventas. Este mes suma ${revenue}.`
            : `Hoy llevas ${n} ${n === 1 ? 'venta' : 'ventas'}. Este mes suma ${revenue}.`;
    };
    ['today-sales', 'monthly-revenue'].map($).filter(Boolean).forEach((el) =>
        new MutationObserver(renderToday).observe(el, { childList: true, characterData: true, subtree: true }));
    renderToday();

    // Cada pendiente copia su número de otro contador (data-mirror) o es el contador mismo,
    // y se resalta cuando es mayor que cero.
    document.querySelectorAll('.att').forEach((att) => {
        const num = att.querySelector('b');
        const source = num.dataset.mirror ? $(num.dataset.mirror) : num;
        if (!source) return;
        const update = () => {
            if (source !== num) num.textContent = source.textContent;
            att.classList.toggle('has', (parseInt(num.textContent) || 0) > 0);
        };
        update();
        new MutationObserver(update).observe(source, { childList: true, characterData: true, subtree: true });
    });

    // Botones del dashboard que llevan a otra sección (data-go)
    document.addEventListener('click', (e) => {
        const b = e.target.closest('#dashboard-section [data-go]');
        if (b) goTo(b.dataset.go);
    });
})();