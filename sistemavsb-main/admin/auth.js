// Inicio de sesión manual (sin Firebase Auth) y arranque del sistema.
// Depende de firebase-config.js y login-config.js.
// Ojo: este login solo oculta la pantalla. La protección real de los datos
// son las "Reglas" de Realtime Database en la consola de Firebase.
(() => {
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

    const $ = (id) => document.getElementById(id);
    const KEY = 'vsb-session';
    let started = false;

    const start = () => {
        if (started) return;
        started = true;
        const s = document.createElement('script');
        s.src = 'script.js?v=4';
        s.onload = () => {
            document.dispatchEvent(new Event('DOMContentLoaded'));
            window.dispatchEvent(new Event('vsb-ready'));
        };
        document.body.appendChild(s);
    };

    const sha256 = async (text) => {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    };

    const logged = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } };

    if (!LOGIN_CONFIG.requireLogin || logged()) {
        $('vsbLogin').hidden = true;
        if (!LOGIN_CONFIG.requireLogin) $('logoutBtn')?.remove();
        start();
        return;
    }

    $('vsbLogin').hidden = false;
    $('vsbLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('vsbLoginErr');
        err.textContent = '';
        const okUser = $('vsbUser').value.trim() === LOGIN_CONFIG.username;
        const okPass = (await sha256($('vsbPass').value)) === LOGIN_CONFIG.passwordHash;
        if (!okUser || !okPass) {
            err.textContent = 'Usuario o contraseña incorrectos.';
            return;
        }
        try { sessionStorage.setItem(KEY, '1'); } catch (x) { /* sin sessionStorage */ }
        $('vsbLogin').hidden = true;
        start();
    });
})();

// Cerrar sesión
document.addEventListener('click', (e) => {
    if (!e.target.closest('#logoutBtn')) return;
    try { sessionStorage.removeItem('vsb-session'); } catch (x) { /* sin sessionStorage */ }
    location.reload();
});