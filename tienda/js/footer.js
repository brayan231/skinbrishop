/* =====================================================
   FOOTER COMPARTIDO — SKINBRI SHOP
   Archivo: js/footer.js
===================================================== */
(() => {
  'use strict';

  if (window.__SB_FOOTER_INIT__) return;
  window.__SB_FOOTER_INIT__ = true;

  const WHATSAPP = '51942571921';
  const waLink = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hola, quisiera información sobre sus productos')}`;

  const script = document.currentScript;
  const base = script?.src
    ? new URL('../', script.src).href
    : (location.pathname.includes('/blog/') || location.pathname.includes('/legal/') ? '../' : '');

  const ruta = href => base + href;

  /* ---------- ESTILOS DEL FOOTER ---------- */
  const CSS = `
.sb-footer {
  --sb-ink: #291e27;
  --sb-text: #6a5c66;
  --sb-rose: #d9558c;
  --sb-dark: #b83e72;
  --sb-blush: #fde8ef;
  --sb-bg: #fbf9fa; /* Fondo limpio y claro */
  --sb-line: #ebdce2;
  --sb-serif: "Cormorant Garamond", Georgia, serif;
  --sb-sans: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
  
  width: 100%;
  background: var(--sb-bg);
  color: var(--sb-text);
  font-family: var(--sb-sans);
  box-sizing: border-box;
  border-top: 1px solid var(--sb-line);
}

.sb-footer * { box-sizing: border-box; }

/* --- NEWSLETTER (Banda superior) --- */
.sb-footer-newsletter {
  background: var(--sb-blush);
  border-bottom: 1px solid var(--sb-line);
  padding: 45px 0;
}
.sb-newsletter-inner {
  width: min(100% - 48px, 1250px);
  margin: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
}
.sb-newsletter-txt h3 {
  margin: 0 0 6px;
  color: var(--sb-ink);
  font-family: var(--sb-serif);
  font-size: 1.8rem;
  font-weight: 600;
}
.sb-newsletter-txt p {
  margin: 0;
  color: var(--sb-text);
  font-size: 13.5px;
}
.sb-newsletter-form {
  display: flex;
  width: 100%;
  max-width: 420px;
  background: #fff;
  border-radius: 999px;
  padding: 6px;
  box-shadow: 0 4px 15px rgba(217, 85, 140, 0.08);
  position: relative;
}
.sb-newsletter-form input {
  flex: 1;
  border: 0;
  background: transparent;
  padding: 0 15px;
  font-family: var(--sb-sans);
  font-size: 13px;
  color: var(--sb-ink);
  outline: none;
}
.sb-newsletter-form button {
  background: var(--sb-rose);
  color: #fff;
  border: 0;
  border-radius: 999px;
  padding: 12px 24px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s;
  white-space: nowrap;
}
.sb-newsletter-form button:hover { background: var(--sb-dark); }
.sb-newsletter-form button:disabled { opacity: 0.7; cursor: wait; }

/* Mensaje de éxito */
.sb-msg-success {
  position: absolute;
  top: 110%;
  left: 0;
  width: 100%;
  background: #2e9e6b;
  color: #fff;
  padding: 10px;
  border-radius: 8px;
  font-size: 12px;
  text-align: center;
  font-weight: 600;
  animation: sbFadeIn .3s;
  box-shadow: 0 4px 12px rgba(46, 158, 107, 0.2);
}
@keyframes sbFadeIn {
  from { opacity: 0; transform: translateY(-5px); }
  to { opacity: 1; transform: translateY(0); }
}

/* --- CUERPO PRINCIPAL (4 Columnas) --- */
.sb-footer-main {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1fr;
  gap: clamp(25px, 4vw, 60px);
  width: min(100% - 48px, 1250px);
  margin: auto;
  padding: 65px 0;
}

/* Columna de la marca */
.sb-footer-brand { max-width: 320px; }
.sb-footer-logo {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  color: var(--sb-ink);
  font-family: var(--sb-serif);
  font-size: 2rem;
  font-weight: 700;
  text-decoration: none;
  margin-bottom: 15px;
}
.sb-footer-logo img { width: 50px; height: 50px; object-fit: contain; }
.sb-footer-brand p {
  margin: 0 0 20px 0;
  color: var(--sb-text);
  font-size: 13px;
  line-height: 1.8;
}

/* Insignia de confianza */
.sb-trust-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  padding: 8px 14px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--sb-ink);
  border: 1px solid var(--sb-line);
  box-shadow: 0 2px 8px rgba(0,0,0,.02);
}
.sb-trust-badge svg { color: #2e9e6b; }

/* Redes sociales */
.sb-socials {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}
.sb-socials a {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #fff;
  color: var(--sb-ink);
  border: 1px solid var(--sb-line);
  transition: all .2s;
}
.sb-socials a:hover {
  background: var(--sb-rose);
  border-color: var(--sb-rose);
  color: #fff;
  transform: translateY(-3px);
}

/* Columnas de enlaces */
.sb-footer-column {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}
.sb-footer-column h3 {
  margin: 0 0 5px;
  color: var(--sb-ink);
  font-family: var(--sb-serif);
  font-size: 1.4rem;
  font-weight: 700;
}
.sb-footer-column a {
  color: var(--sb-text);
  font-size: 13px;
  text-decoration: none;
  transition: color .2s, transform .2s;
}
.sb-footer-column a:hover {
  color: var(--sb-rose);
  transform: translateX(4px);
}

/* --- PARTE INFERIOR (Copyright y Pagos) --- */
.sb-footer-bottom {
  background: #fff;
  border-top: 1px solid var(--sb-line);
  padding: 25px 0;
}
.sb-footer-bottom-inner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  width: min(100% - 48px, 1250px);
  margin: auto;
}
.sb-footer-bottom p {
  margin: 0;
  color: var(--sb-text);
  font-size: 12px;
}

/* Iconos de pago minimalistas */
.sb-payment-icons {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sb-payment-icons span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  background: var(--sb-bg);
  border: 1px solid var(--sb-line);
  border-radius: 4px;
  font-size: 9px;
  font-weight: 800;
  color: var(--sb-ink);
}

/* Enlaces legales finales */
.sb-legal-links {
  display: flex;
  gap: 15px;
}
.sb-legal-links a {
  color: var(--sb-text);
  font-size: 12px;
  text-decoration: none;
  font-weight: 500;
}
.sb-legal-links a:hover {
  color: var(--sb-rose);
}

/* --- RESPONSIVE --- */
@media (max-width: 992px) {
  .sb-newsletter-inner { flex-direction: column; text-align: center; align-items: center; }
  .sb-footer-main { grid-template-columns: 1fr 1fr; gap: 40px; }
  .sb-footer-bottom-inner { flex-direction: column; text-align: center; }
}

@media (max-width: 520px) {
  .sb-newsletter-form { flex-direction: column; border-radius: 12px; padding: 10px; background: transparent; box-shadow: none; gap: 10px; }
  .sb-newsletter-form input { padding: 12px 15px; background: #fff; border-radius: 8px; border: 1px solid var(--sb-line); }
  .sb-newsletter-form button { width: 100%; border-radius: 8px; padding: 14px; }
  .sb-footer-main { grid-template-columns: 1fr; gap: 35px; padding: 45px 0; width: calc(100% - 32px); }
  .sb-footer-brand { max-width: 100%; text-align: center; display: flex; flex-direction: column; align-items: center; }
  .sb-socials { justify-content: center; }
  .sb-footer-column { align-items: center; text-align: center; }
  .sb-footer-bottom-inner { width: calc(100% - 32px); }
  .sb-payment-icons { flex-wrap: wrap; justify-content: center; }
}
`;

  /* ---------- HTML DEL FOOTER ---------- */
  const footerHTML = `
    <footer class="sb-footer">
      
      <!-- Newsletter -->
      <div class="sb-footer-newsletter">
        <div class="sb-newsletter-inner">
          <div class="sb-newsletter-txt">
            <h3>Únete a la comunidad SkinBri Shop</h3>
            <p>Recibe tips de skincare, lanzamientos y ofertas exclusivas directo a tu correo.</p>
          </div>
          <form class="sb-newsletter-form" id="sb-news-form">
            <input type="email" id="sb-news-email" placeholder="Tu correo electrónico" required aria-label="Tu correo electrónico">
            <button type="submit" id="sb-news-btn">Suscribirme</button>
          </form>
        </div>
      </div>

      <!-- Cuerpo principal -->
      <div class="sb-footer-main">
        <div class="sb-footer-brand">
          <a class="sb-footer-logo" href="${ruta('index.html')}">
            <img src="${ruta('logo.png')}" alt="SkinBri Shop" width="50" height="50">
            <span>SkinBri Shop</span>
          </a>
          <p>Skincare coreano seleccionado para tu día a día. Encuentra lo mejor para tu piel con asesoría personalizada.</p>
          
          <div class="sb-trust-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            100% Productos originales
          </div>

          <div class="sb-socials">
            <a href="#" aria-label="Instagram" target="_blank" rel="noopener">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
            </a>
            <a href="#" aria-label="TikTok" target="_blank" rel="noopener">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"></path></svg>
            </a>
            <a href="${waLink}" aria-label="WhatsApp" target="_blank" rel="noopener">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
            </a>
          </div>
        </div>
        
        <div class="sb-footer-column">
          <h3>Tienda</h3>
          <a href="${ruta('catalogo.html')}">Catálogo completo</a>
          <a href="${ruta('rutina.html')}">Arma tu rutina</a>
          <!-- AQUÍ ESTÁ EL CAMBIO: Agregamos ../ para que suba de nivel -->
          <a href="${ruta('../blog/index.html')}">Blog de skincare</a>
          <a href="${ruta('nosotros.html')}">Sobre nosotros</a>
        </div>
        
        <div class="sb-footer-column">
          <h3>Ayuda</h3>
          <a href="${ruta('faq.html')}">Preguntas frecuentes</a>
          <a href="${ruta('seguimiento.html')}">Rastrear pedido</a>
          <a href="${ruta('contacto.html')}">Contacto</a>
          <a href="${waLink}" target="_blank" rel="noopener noreferrer">Atención por WhatsApp</a>
        </div>
        
        <div class="sb-footer-column">
          <h3>Legal</h3>
          <a href="${ruta('politicas.html')}">Políticas de privacidad</a>
          <a href="${ruta('libro-reclamaciones.html')}">Libro de reclamaciones</a>
          <a href="${ruta('politicas.html')}">Términos y condiciones</a>
          <a href="${ruta('politicas.html')}">Envíos y devoluciones</a>
        </div>
      </div>
      
      <!-- Bottom Bar -->
      <div class="sb-footer-bottom">
        <div class="sb-footer-bottom-inner">
          <p>&copy; ${new Date().getFullYear()} SkinBri Shop. Todos los derechos reservados.</p>
          
      

          <div class="sb-legal-links">
            <a href="${ruta('libro-reclamaciones.html')}">Libro de Reclamaciones</a>
          </div>
        </div>
      </div>
    </footer>
  `;

  const montarFooter = () => {
    if (document.querySelector('.sb-footer')) return;

    if (!document.getElementById('sb-footer-estilos')) {
      const st = document.createElement('style');
      st.id = 'sb-footer-estilos';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    document.body.insertAdjacentHTML('beforeend', footerHTML);

    // Lógica del formulario con Firebase
    const form = document.getElementById('sb-news-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('sb-news-email');
        const btn = document.getElementById('sb-news-btn');
        const email = input.value.trim();
        
        if (!email) return;

        btn.textContent = 'Enviando...';
        btn.disabled = true;

        try {
          if (!window.firebase) {
            await new Promise((resolve, reject) => {
              const s = document.createElement('script');
              // AQUÍ ESTÁ EL OTRO CAMBIO: Agregamos ../ para que Firebase cargue bien desde el blog
              s.src = ruta('../js/firebase-config.js');
              s.onload = resolve;
              s.onerror = reject;
              document.head.appendChild(s);
            });
          }

          if (!window.firebase.apps.length) {
            window.firebase.initializeApp(firebaseConfig);
          }

          await window.firebase.database().ref('suscriptores').push({
            email: email,
            fecha: new Date().toISOString(),
            origen: 'footer'
          });

          input.value = '';
          const msj = document.createElement('div');
          msj.className = 'sb-msg-success';
          msj.textContent = '¡Gracias por suscribirte!';
          form.appendChild(msj);
          
          setTimeout(() => msj.remove(), 4000);

        } catch (error) {
          console.error(error);
          alert('Hubo un error al suscribirte. Inténtalo más tarde.');
        } finally {
          btn.textContent = 'Suscribirme';
          btn.disabled = false;
        }
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montarFooter, { once: true });
  } else {
    montarFooter();
  }
})();