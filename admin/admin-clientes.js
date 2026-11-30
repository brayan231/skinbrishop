// Botones de "Seleccionar Cliente" en Ventas: Ver todos, Frecuentes y Ver información.
// Usa getClients() y getSales() de script.js (ya cargado cuando se hace clic).
(() => {
    const $ = (id) => document.getElementById(id);
    const select = () => $('sale-client');
    const panel = () => $('client-info-expanded');
    const soles = (n) => 'S/ ' + (Number(n) || 0).toFixed(2);

    // Se arma con textContent para que ningún dato del cliente se interprete como HTML
    const el = (tag, text, className) => {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    };

    const setOpen = (open) => {
        panel()?.classList.toggle('show', open);
        const button = document.querySelector('.toggle-client-info');
        if (!button) return;
        button.classList.toggle('expanded', open);
        button.querySelector('span').textContent = open ? 'Ocultar información' : 'Ver información del cliente';
    };

    async function showInfo() {
        const id = select()?.value;
        if (!id) {
            panel().replaceChildren(el('p', 'Primero selecciona un cliente.'));
            return;
        }
        const [clients, sales] = await Promise.all([getClients(), getSales()]);
        const client = clients.find((c) => String(c.id) === id);
        if (!client) return;
        const own = sales.filter((s) => String(s.clientId) === id);
        const rows = [
            ['DNI', client.dni],
            ['Teléfono', client.phone],
            ['Correo', client.email],
            ['Compras', String(own.length)],
            ['Total comprado', soles(own.reduce((sum, s) => sum + (Number(s.total) || 0), 0))]
        ];
        const list = el('dl', '', 'ci-list');
        rows.forEach(([label, value]) => {
            const row = el('div');
            row.append(el('dt', label), el('dd', value || 'Sin registrar'));
            list.append(row);
        });
        panel().replaceChildren(el('strong', client.name), list);
    }

    window.handleClientSelect = () => {
        const indicator = document.querySelector('.client-selected-indicator');
        if (indicator) indicator.hidden = !select().value;
        document.querySelector('.client-selector-enhanced')?.classList.toggle('has-client', !!select().value);
        if (panel()?.classList.contains('show')) showInfo();
    };

    window.toggleClientInfo = () => {
        const open = !panel().classList.contains('show');
        setOpen(open);
        if (open) showInfo();
    };

    window.showAllClients = () => {
        setOpen(false);
        const s = select();
        s.focus();
        try { s.showPicker(); } catch (e) { /* navegador sin showPicker: queda enfocado */ }
    };

    window.showFrequentClients = async () => {
        const [clients, sales] = await Promise.all([getClients(), getSales()]);
        const top = clients
            .map((c) => ({ ...c, count: sales.filter((s) => s.clientId === c.id).length }))
            .filter((c) => c.count > 0)
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
        const buttons = top.map((c) => {
            const b = el('button', `${c.name} · ${c.count} ${c.count === 1 ? 'compra' : 'compras'}`, 'ci-pick');
            b.type = 'button';
            b.addEventListener('click', () => {
                select().value = String(c.id);
                select().dispatchEvent(new Event('change', { bubbles: true }));
                setOpen(false);
            });
            return b;
        });
        panel().replaceChildren(...(buttons.length ? buttons : [el('p', 'Todavía no hay clientes con compras.')]));
        setOpen(true);
        document.querySelector('.toggle-client-info span').textContent = 'Ocultar información';
    };
})();
