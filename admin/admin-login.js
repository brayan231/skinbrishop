/* ===== Login manual y arranque protegido del sistema ===== */
(() => {
  const REQUIRE_LOGIN = true;   // false = entrar sin login
  const USUARIO = 'admin';
  // Huella SHA-256 de la contraseña (clave actual: skinbri2026)
  const CLAVE_HASH = 'd9cddb03581012d7296ebb2fc4767cd41e09b48f676b2a4d2eba97d3071adb3b';
  const firebaseConfig = {
    apiKey: "AIzaSyBakQa9cYhWsaL1ozkpNS9K1CXRR2dYbI8",
    authDomain: "basededatos-b8f89.firebaseapp.com",
    databaseURL: "https://basededatos-b8f89-default-rtdb.firebaseio.com",
    projectId: "basededatos-b8f89",
    storageBucket: "basededatos-b8f89.firebasestorage.app",
    messagingSenderId: "1026805766467",
    appId: "1:1026805766467:web:16c5b1c8e8c4d42b4e37f6"
};
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const $ = (id) => document.getElementById(id);
  const load = (src) => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error(src)); document.body.appendChild(s); });
  let started = false;
  const start = async () => {
    if (started) return; started = true;
    try {
     await load('script.js?v=15');
     document.dispatchEvent(new Event('DOMContentLoaded'));
     await load('vsb-extras.js?v=10');
     window.dispatchEvent(new Event('vsb-ready'));
    } catch (e) { started = false; alert('No se pudo cargar el sistema. Revisa tu conexión y recarga la página.'); }
  };
  if (!REQUIRE_LOGIN) { $('vsbLogin').hidden = true; $('logoutBtn')?.remove(); start(); return; }
  const say = (t) => { $('vsbLoginMsg').textContent = t; };
  const sha256 = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const dentro = () => { try { return sessionStorage.getItem('vsb-session') === '1'; } catch (e) { return false; } };
  if (dentro()) { $('vsbLogin').hidden = true; start(); }
  $('vsbLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault(); say('');
    const ok = $('vsbUser').value.trim() === USUARIO && (await sha256($('vsbPass').value)) === CLAVE_HASH;
    if (!ok) return say('Usuario o contraseña incorrectos.');
    try { sessionStorage.setItem('vsb-session', '1'); } catch (x) {}
    $('vsbLogin').hidden = true; start();
  });
  $('logoutBtn')?.addEventListener('click', () => { try { sessionStorage.removeItem('vsb-session'); } catch (x) {} location.reload(); });
})();
