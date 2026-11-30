// La rueda del mouse no cambia precios, cantidades ni stock: se suelta el campo y la página sigue bajando.
// Vale para todos los campos numéricos, también los que se crean después.
document.addEventListener('wheel', (e) => {
    const campo = e.target;
    if (campo instanceof HTMLInputElement && campo.type === 'number' && campo === document.activeElement) {
        campo.blur();
    }
}, { capture: true, passive: true });
