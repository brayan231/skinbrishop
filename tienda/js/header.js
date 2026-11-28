/* =====================================================
   HEADER COMPARTIDO — SKINBRI SHOP
   Archivo: js/header.js
   Mega menú: 4 columnas (Categorías · Marcas · Destacados · Promo)
===================================================== */
(() => {
  'use strict';

  if (window.__SB_HEADER_INIT__) return;
  window.__SB_HEADER_INIT__ = true;

  /* ---------- CONFIGURACIÓN ---------- */
  const WHATSAPP = '51942571921';
  const ENVIO_GRATIS = 150;

  // Misma clave utilizada por js/tienda.js
  const CART_KEY = 'tienda-cart';
  const CART_KEY_ANTERIOR = 'skinbri_cart';

  const FAV_KEY = 'skinbri_favoritos';
  const USER_KEY = 'skinbri_usuario';
  const PRODUCTOS_RUTA = 'products';

  const POPULARES = [
    'Protector solar',
    'Sérum',
    'Limpiador',
    'Mascarilla',
    'Hidratante'
  ];

  const MARCAS = [
    ['COSRX', 'catalogo.html?marca=cosrx'],
    ['Beauty of Joseon', 'catalogo.html?marca=beauty-of-joseon'],
    ['Skin1004', 'catalogo.html?marca=skin1004'],
    ['Round Lab', 'catalogo.html?marca=round-lab'],
    ['Isntree', 'catalogo.html?marca=isntree'],
    ['Anua', 'catalogo.html?marca=anua'],
    ['Torriden', 'catalogo.html?marca=torriden'],
    ['Numbuzin', 'catalogo.html?marca=numbuzin']
  ];

  const ANUNCIOS = [
    () => envioTexto(),
    () => 'Skincare coreano seleccionado',
    () => 'Envíos a otras ciudades',
    () => 'Atención por WhatsApp'
  ];

  /* ---------- CATEGORÍAS Y SUBCATEGORÍAS ---------- */
  const CATEGORIAS = [
    {
      id: 'rostro',
      nombre: 'Rostro',
      subcategorias: [
        ['Limpiadores', 'limpiadores'],
        ['Tónicos', 'tonicos'],
        ['Exfoliantes', 'exfoliantes'],
        ['Esencias', 'esencias'],
        ['Sérums', 'serums'],
        ['Hidratantes', 'hidratantes'],
        ['Cremas faciales', 'cremas-faciales'],
        ['Aceites faciales', 'aceites-faciales']
      ]
    },
    {
      id: 'proteccion-solar',
      nombre: 'Protección solar',
      subcategorias: [
        ['Protectores solares', 'protectores-solares'],
        ['Protectores con color', 'protectores-con-color'],
        ['Protectores en barra', 'protectores-en-barra'],
        ['Protección solar corporal', 'proteccion-solar-corporal'],
        ['After sun', 'after-sun']
      ]
    },
    {
      id: 'ojos',
      nombre: 'Ojos',
      subcategorias: [
        ['Contorno de ojos', 'contorno-de-ojos'],
        ['Parches para ojos', 'parches-ojos'],
        ['Sérums para ojos', 'serums-ojos'],
        ['Cremas para ojos', 'cremas-ojos']
      ]
    },
    {
      id: 'labios',
      nombre: 'Labios',
      subcategorias: [
        ['Bálsamos labiales', 'balsamos-labiales'],
        ['Mascarillas labiales', 'mascarillas-labiales'],
        ['Exfoliantes labiales', 'exfoliantes-labiales'],
        ['Tratamientos labiales', 'tratamientos-labios']
      ]
    },
    {
      id: 'mascarillas',
      nombre: 'Mascarillas',
      subcategorias: [
        ['Mascarillas de tela', 'mascarillas-tela'],
        ['Mascarillas de arcilla', 'mascarillas-arcilla'],
        ['Mascarillas nocturnas', 'mascarillas-nocturnas'],
        ['Sleeping packs', 'sleeping-packs']
      ]
    },
    {
      id: 'tratamientos',
      nombre: 'Tratamientos',
      subcategorias: [
        ['Acné e imperfecciones', 'acne'],
        ['Manchas', 'manchas'],
        ['Poros', 'poros'],
        ['Antiedad', 'antiedad'],
        ['Barrera cutánea', 'barrera-cutanea'],
        ['Rojeces y piel sensible', 'piel-sensible']
      ]
    },
    {
      id: 'cuerpo',
      nombre: 'Cuidado corporal',
      subcategorias: [
        ['Cremas corporales', 'cremas-corporales'],
        ['Exfoliantes corporales', 'exfoliantes-corporales'],
        ['Jabones y limpieza', 'jabones'],
        ['Tratamientos corporales', 'tratamientos-corporales']
      ]
    },
    {
      id: 'marcas',
      nombre: 'Marcas',
      subcategorias: [
        ['Todas las marcas', 'todas-las-marcas'],
        ['Marcas coreanas', 'marcas-coreanas']
      ]
    },
    {
      id: 'ofertas-novedades',
      nombre: 'Ofertas y novedades',
      subcategorias: [
        ['Nuevos ingresos', 'nuevos'],
        ['Más vendidos', 'mas-vendidos'],
        ['Ofertas', 'ofertas'],
        ['Packs y sets', 'packs']
      ]
    }
  ];

  /* ---------- MENÚ PRINCIPAL ---------- */
  const MENU = [
    { t: 'Inicio', href: 'index.html' },
    {
      t: 'Catálogo',
      href: 'catalogo.html',
      mega: {
        cols: CATEGORIAS,
        promo: {
          txt: '¿No sabes por dónde empezar?',
          btn: 'Arma tu rutina',
          href: 'rutina.html'
        }
      }
    },
    { t: 'Rutina', href: 'rutina.html' },
    { t: 'Blog', href: 'blog/', match: '/blog/' },
    { t: 'Nosotros', href: 'nosotros.html' },
    { t: 'Contacto', href: 'contacto.html' },
    { t: 'Ayuda', href: 'faq.html' },
    { t: 'Rastrear pedido', href: 'seguimiento.html' }
  ];

  const PAGINAS = {
    'catalogo.html': 'Catálogo',
    'producto.html': 'Producto',
    'carrito.html': 'Carrito',
    'rutina.html': 'Rutina',
    'nosotros.html': 'Nosotros',
    'contacto.html': 'Contacto',
    'faq.html': 'Ayuda',
    'politicas.html': 'Políticas',
    'libro-reclamaciones.html': 'Libro de reclamaciones',
    'seguimiento.html': 'Rastrear pedido',
    'cuenta.html': 'Mi cuenta'
  };

  // 🔧 FIX: aceptamos checkout/checkout.html y gracias/gracias.html
  const PAGINAS_PAGO = [];

  /* ---------- ESTILOS ---------- */
  const CSS = `
.sb-header-mount,.sb-drawer,.sb-tabbar{
  --sb-ink:#291e27;
  --sb-text:#766873;
  --sb-rose:#d9558c;
  --sb-dark:#b83e72;
  --sb-blush:#fde8ef;
  --sb-line:#f0dbe4;
  --sb-ok:#2e9e6b;
  --sb-serif:"Cormorant Garamond",Georgia,serif;
  --sb-sans:"Inter",system-ui,-apple-system,"Segoe UI",sans-serif;
  --sb-hh:120px;
}
.sb-top-bar,.sb-header,.sb-crumbs,.sb-drawer,.sb-tabbar,.sb-skip{font-family:var(--sb-sans);box-sizing:border-box}
.sb-header *,.sb-top-bar *,.sb-crumbs *,.sb-drawer *,.sb-tabbar *{box-sizing:border-box}
.sb-header-mount{display:contents}
.sb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
body.sb-menu-open,body.sb-drawer-open{overflow:hidden}
.sb-header :focus-visible,.sb-drawer :focus-visible,.sb-tabbar :focus-visible,.sb-crumbs :focus-visible,.sb-skip:focus-visible{outline:3px solid #e98ab0;outline-offset:2px;border-radius:6px}
.sb-skip{position:absolute;left:12px;top:-60px;z-index:2000;padding:10px 16px;border-radius:8px;background:var(--sb-ink);color:#fff;font-size:13px;font-weight:600;text-decoration:none;transition:top .15s}
.sb-skip:focus{top:10px}
.sb-top-bar{position:relative;display:flex;align-items:center;justify-content:center;min-height:38px;padding:8px 44px;background:var(--sb-ink);color:#fff;text-align:center;font-size:12px;letter-spacing:.3px;font-weight:500}
.sb-top-bar[hidden]{display:none}
.sb-top-msg{margin:0;transition:opacity .35s}
.sb-top-msg.is-out{opacity:0}
.sb-top-msg strong{color:#f7b6cf;font-weight:700}
.sb-top-close{position:absolute;right:8px;top:50%;width:30px;height:30px;margin-top:-15px;border:0;border-radius:50%;background:none;color:#d6c7d0;font-size:18px;line-height:1;cursor:pointer}
.sb-top-close:hover{color:#fff;background:rgba(255,255,255,.1)}
.sb-header{position:sticky;top:0;z-index:1000;width:100%;background:rgba(255,255,255,.98);border-bottom:1px solid var(--sb-line);box-shadow:0 3px 18px rgba(89,45,67,.045);backdrop-filter:blur(8px)}
.sb-wrap{width:min(100% - 48px,1320px);margin:0 auto}
.sb-main{display:grid;grid-template-columns:auto minmax(260px,1fr) auto;align-items:center;gap:clamp(16px,3vw,44px);min-height:80px;transition:min-height .2s}
.sb-header.is-scrolled .sb-main{min-height:62px}
.sb-brand{display:inline-flex;align-items:center;gap:11px;color:var(--sb-ink);font-family:var(--sb-serif);font-size:clamp(1.4rem,2.4vw,1.8rem);font-weight:700;text-decoration:none;white-space:nowrap}
.sb-brand img{display:block;width:49px;height:49px;object-fit:contain;transition:width .2s,height .2s}
.sb-header.is-scrolled .sb-brand img{width:40px;height:40px}
.sb-menu-toggle{display:none;flex-shrink:0;width:44px;height:44px;padding:11px;border:1px solid var(--sb-line);border-radius:10px;background:#fff;cursor:pointer}
.sb-menu-toggle span{display:block;width:100%;height:2px;margin:4px 0;border-radius:2px;background:var(--sb-ink);transition:transform .2s,opacity .2s}
.sb-menu-toggle[aria-expanded="true"] span:nth-child(1){transform:translateY(6px) rotate(45deg)}
.sb-menu-toggle[aria-expanded="true"] span:nth-child(2){opacity:0}
.sb-menu-toggle[aria-expanded="true"] span:nth-child(3){transform:translateY(-6px) rotate(-45deg)}
.sb-search{position:relative;width:100%;max-width:640px;justify-self:center}
.sb-search form{display:flex;align-items:center;gap:6px;height:46px;padding:0 5px 0 16px;border:1.5px solid var(--sb-line);border-radius:999px;background:#fffafb;transition:border-color .2s,box-shadow .2s}
.sb-search form:focus-within{border-color:var(--sb-rose);box-shadow:0 0 0 4px rgba(217,85,140,.12);background:#fff}
.sb-search form>svg{flex-shrink:0;color:var(--sb-text)}
.sb-search input{flex:1;min-width:0;height:100%;padding:0 4px;border:0;background:none;color:var(--sb-ink);font:inherit;font-size:14.5px}
.sb-search input:focus{outline:none}
.sb-search input::-webkit-search-cancel-button{display:none}
.sb-search button[type=submit]{height:36px;padding:0 20px;border:0;border-radius:999px;background:var(--sb-rose);color:#fff;font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:background .2s}
.sb-search button[type=submit]:hover{background:var(--sb-dark)}
.sb-suggest{position:absolute;top:calc(100% + 8px);left:0;right:0;max-height:min(70vh,460px);overflow-y:auto;padding:10px;border:1px solid var(--sb-line);border-radius:18px;background:#fff;box-shadow:0 18px 40px rgba(89,45,67,.14);z-index:1001}
.sb-suggest[hidden]{display:none}
.sb-sg-title{margin:4px 8px 8px;color:var(--sb-text);font-size:11.5px;font-weight:700;letter-spacing:.4px}
.sb-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 6px 6px}
.sb-chip{padding:8px 14px;border:1px solid var(--sb-line);border-radius:999px;background:#fffafb;color:var(--sb-ink);font-size:13px;text-decoration:none;transition:background .2s,border-color .2s}
.sb-chip:hover{background:var(--sb-blush);border-color:#fbd3e1}
.sb-sg-item{display:flex;align-items:center;gap:12px;padding:8px;border-radius:12px;color:var(--sb-ink);text-decoration:none}
.sb-sg-item:hover,.sb-sg-item.is-sel{background:var(--sb-blush)}
.sb-sg-img{flex-shrink:0;width:48px;height:48px;border-radius:10px;background:var(--sb-blush) center/cover no-repeat}
.sb-sg-txt{flex:1;min-width:0}
.sb-sg-txt strong{display:block;overflow:hidden;font-size:14px;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.sb-sg-txt small{color:var(--sb-text);font-size:12px}
.sb-sg-price{flex-shrink:0;color:var(--sb-dark);font-size:14px;font-weight:700}
.sb-sg-all{display:block;margin-top:6px;padding:12px;border-top:1px solid var(--sb-line);color:var(--sb-dark);font-size:13.5px;font-weight:600;text-align:center;text-decoration:none}
.sb-sg-all:hover{text-decoration:underline}
.sb-sg-empty{margin:0;padding:14px 10px;color:var(--sb-text);font-size:14px}
.sb-actions{display:flex;align-items:center;gap:2px}
.sb-icon-btn{position:relative;display:inline-flex;align-items:center;gap:7px;padding:9px 10px;border:0;border-radius:10px;background:none;color:var(--sb-ink);font:inherit;font-size:13px;font-weight:600;text-decoration:none;white-space:nowrap;cursor:pointer;transition:color .2s,background .2s}
.sb-icon-btn:hover{color:var(--sb-dark);background:#fff4f8}
.sb-icon-btn.sb-wa{color:#1f8f5f}
.sb-icon-btn.sb-wa:hover{color:#146c46;background:#eefaf3}
.sb-badge{position:absolute;top:1px;left:22px;min-width:18px;height:18px;padding:0 4px;display:flex;align-items:center;justify-content:center;border-radius:9px;background:var(--sb-rose);color:#fff;font-size:10px;font-weight:700;line-height:1}
.sb-badge[hidden]{display:none}
.sb-nav{border-top:1px solid #f7edf1}
.sb-menu{display:flex;justify-content:center;gap:clamp(18px,3vw,40px);margin:0;padding:0;list-style:none}
.sb-menu-item>a{position:relative;display:inline-block;padding:13px 0;color:var(--sb-ink);font-size:12.5px;font-weight:600;letter-spacing:.5px;text-decoration:none;text-transform:uppercase;white-space:nowrap;transition:color .2s}
.sb-menu-item>a::after{content:"";position:absolute;right:0;bottom:6px;left:0;height:2px;background:var(--sb-rose);transform:scaleX(0);transform-origin:right;transition:transform .25s}
.sb-menu-item>a:hover,.sb-menu-item>a:focus-visible,.sb-menu-item>a[aria-current="page"]{color:var(--sb-dark)}
.sb-menu-item>a:hover::after,.sb-menu-item>a:focus-visible::after,.sb-menu-item>a[aria-current="page"]::after{transform:scaleX(1);transform-origin:left}
.sb-menu-item.has-dropdown>a::before{content:"▾";margin-right:5px;font-size:8px;opacity:.6;vertical-align:middle}
.sb-only-mobile{display:none}
.sb-menu-item.has-dropdown{position:static}
.sb-menu-item.has-dropdown>a{display:inline-flex;align-items:center;gap:6px}
.sb-menu-item.has-dropdown>a::before{content:none}
.sb-caret{width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:4.5px solid currentColor;opacity:.55;transition:transform .2s,opacity .2s}
.sb-menu-item.has-dropdown:hover>a .sb-caret,.sb-menu-item.has-dropdown[data-open="true"]>a .sb-caret{transform:rotate(180deg);opacity:1}
.sb-mega{position:absolute;top:100%;left:0;right:0;padding:0;border-top:1px solid var(--sb-line);border-bottom:1px solid var(--sb-line);background:#fff;box-shadow:0 22px 40px rgba(89,45,67,.10);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(6px);transition:opacity .2s,transform .2s,visibility .2s}
.sb-menu-item.has-dropdown:hover>.sb-mega,.sb-menu-item.has-dropdown:focus-within>.sb-mega,.sb-menu-item.has-dropdown[data-open="true"]>.sb-mega{opacity:1;visibility:visible;pointer-events:auto;transform:none}
.sb-mega>.sb-wrap{padding:22px 0 26px}
.sb-mega-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,.85fr) minmax(0,.85fr) minmax(0,1fr);gap:clamp(18px,2.4vw,38px);align-items:start}
.sb-mega-eyebrow{margin:0 0 10px;color:var(--sb-text);font-size:10.5px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase}
.sb-mega-cat-cols{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}
.sb-mega-cat-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:1px}
.sb-mega-cat{position:relative}
.sb-mega-cat-link{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 9px;border-radius:8px;color:var(--sb-ink);font-size:13px;font-weight:500;text-decoration:none;transition:background .15s,color .15s}
.sb-mega-cat-arrow{flex-shrink:0;opacity:0;transform:translateX(-3px);transition:opacity .15s,transform .15s;color:var(--sb-dark)}
.sb-mega-cat:hover>.sb-mega-cat-link,.sb-mega-cat:focus-within>.sb-mega-cat-link{background:var(--sb-blush);color:var(--sb-dark)}
.sb-mega-cat:hover>.sb-mega-cat-link .sb-mega-cat-arrow,.sb-mega-cat:focus-within>.sb-mega-cat-link .sb-mega-cat-arrow{opacity:1;transform:none}
.sb-mega-sub{position:absolute;left:100%;top:-6px;min-width:190px;padding:8px 8px 8px 14px;display:none;flex-direction:column;gap:1px;background:#fff;border-radius:12px;box-shadow:0 12px 28px rgba(89,45,67,.14);border:1px solid var(--sb-line);z-index:5}
.sb-mega-cat:hover>.sb-mega-sub,.sb-mega-cat:focus-within>.sb-mega-sub{display:flex}
.sb-mega-sub>a{padding:6px 9px;border-radius:6px;color:var(--sb-text);font-size:12.5px;text-decoration:none;transition:background .15s,color .15s}
.sb-mega-sub>a:hover{background:var(--sb-blush);color:var(--sb-dark)}
.sb-mega-sub-all{margin-top:4px;padding-top:7px !important;border-top:1px solid var(--sb-line);color:var(--sb-dark) !important;font-weight:700}
.sb-mega-marca-list{margin:0 0 10px;padding:0;list-style:none;display:flex;flex-direction:column;gap:1px}
.sb-mega-marca-list a{display:block;padding:6px 8px;border-radius:7px;color:var(--sb-ink);font-size:12.5px;text-decoration:none;transition:background .15s,color .15s}
.sb-mega-marca-list a:hover{background:var(--sb-blush);color:var(--sb-dark)}
.sb-mega-side{display:flex;flex-direction:column;gap:18px}
.sb-mega-link-list{margin:0 0 10px;padding:0;list-style:none;display:flex;flex-direction:column;gap:1px}
.sb-mega-link-list a{display:block;padding:6px 8px;border-radius:7px;color:var(--sb-ink);font-size:12.5px;text-decoration:none;transition:background .15s,color .15s}
.sb-mega-link-list a:hover{background:var(--sb-blush);color:var(--sb-dark)}
.sb-mega-ver-todo{display:inline-flex;align-items:center;gap:5px;color:var(--sb-dark);font-size:11.5px;font-weight:700;text-decoration:none}
.sb-mega-ver-todo:hover{text-decoration:underline}
.sb-mega-trust{padding-top:14px;border-top:1px solid var(--sb-line)}
.sb-mega-trust ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:7px}
.sb-mega-trust li{display:flex;align-items:flex-start;gap:8px;color:var(--sb-text);font-size:12px;line-height:1.4}
.sb-mega-ico{flex-shrink:0;color:var(--sb-rose);font-size:10px;line-height:1.6}
.sb-mega-promo{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:8px;padding:22px 20px 20px;border-radius:16px;background:linear-gradient(150deg,var(--sb-blush) 0%,#fce3ec 60%,#fbd9e6 100%);color:var(--sb-ink);text-decoration:none;isolation:isolate;transition:transform .2s,box-shadow .2s}
.sb-mega-promo:hover{transform:translateY(-2px);box-shadow:0 16px 32px rgba(184,62,114,.18)}
.sb-mega-promo-glow{position:absolute;inset:auto -40px -60px auto;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(217,85,140,.28),transparent 70%);z-index:-1}
.sb-mega-promo-tag{align-self:flex-start;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.7);color:var(--sb-dark);font-size:10px;font-weight:700;letter-spacing:.8px;text-transform:uppercase}
.sb-mega-promo-title{font-family:var(--sb-serif);font-size:1.35rem;font-weight:600;line-height:1.15;color:var(--sb-ink)}
.sb-mega-promo-text{font-size:12px;line-height:1.5;color:var(--sb-text)}
.sb-mega-promo-cta{margin-top:6px;display:inline-flex;align-items:center;gap:6px;align-self:flex-start;padding:8px 14px;border-radius:999px;background:var(--sb-ink);color:#fff;font-size:12px;font-weight:600;transition:background .2s}
.sb-mega-promo:hover .sb-mega-promo-cta{background:var(--sb-dark)}
.sb-header.is-pay .sb-main{grid-template-columns:1fr auto 1fr}
.sb-secure{display:inline-flex;align-items:center;gap:8px;color:var(--sb-ok);font-size:13px;font-weight:700}
.sb-back{justify-self:end;color:var(--sb-dark);font-size:13.5px;font-weight:600;text-decoration:none}
.sb-back:hover{text-decoration:underline}
.sb-crumbs{width:min(100% - 48px,1320px);margin:0 auto;padding:14px 0 0}
.sb-crumbs ol{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none;color:var(--sb-text);font-size:12.5px}
.sb-crumbs li+li::before{content:"›";margin-right:6px;color:#c9b6c0}
.sb-crumbs a{color:var(--sb-text);text-decoration:none}
.sb-crumbs a:hover{color:var(--sb-dark);text-decoration:underline}
.sb-crumbs [aria-current]{color:var(--sb-ink);font-weight:600}
.sb-overlay{position:fixed;inset:0;z-index:1900;background:rgba(41,30,39,.5);opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s}
.sb-overlay.is-open{opacity:1;visibility:visible}
.sb-drawer{position:fixed;top:0;right:0;bottom:0;z-index:2000;display:flex;flex-direction:column;width:min(100%,420px);background:#fff;box-shadow:-18px 0 40px rgba(41,30,39,.16);transform:translateX(105%);visibility:hidden;transition:transform .3s,visibility .3s}
.sb-drawer.is-open{transform:none;visibility:visible}
.sb-dr-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid var(--sb-line)}
.sb-dr-head h2{margin:0;color:var(--sb-ink);font-family:var(--sb-serif);font-size:1.7rem;font-weight:600}
.sb-dr-close{width:38px;height:38px;border:0;border-radius:50%;background:none;color:var(--sb-ink);font-size:22px;cursor:pointer}
.sb-dr-close:hover{background:var(--sb-blush)}
.sb-dr-ship{padding:14px 20px;background:#fffafb;border-bottom:1px solid var(--sb-line);color:var(--sb-ink);font-size:13px}
.sb-dr-ship[hidden]{display:none}
.sb-bar{height:6px;margin-top:8px;border-radius:99px;background:var(--sb-line);overflow:hidden}
.sb-bar i{display:block;height:100%;width:0;border-radius:99px;background:var(--sb-rose);transition:width .4s}
.sb-bar.is-full i{background:var(--sb-ok)}
.sb-dr-body{flex:1;overflow-y:auto;padding:6px 20px}
.sb-ci{display:grid;grid-template-columns:64px 1fr auto;gap:12px;align-items:start;padding:14px 0;border-bottom:1px solid #f7edf1}
.sb-ci-img{width:64px;height:64px;border-radius:12px;background:var(--sb-blush) center/cover no-repeat}
.sb-ci-name{margin:0 0 4px;color:var(--sb-ink);font-size:14px;font-weight:600;line-height:1.3}
.sb-ci-price{color:var(--sb-dark);font-size:14px;font-weight:700}
.sb-qty{display:inline-flex;align-items:center;margin-top:8px;border:1px solid var(--sb-line);border-radius:999px}
.sb-qty button{width:30px;height:30px;border:0;background:none;color:var(--sb-ink);font-size:16px;cursor:pointer;border-radius:50%}
.sb-qty button:hover{background:var(--sb-blush)}
.sb-qty span{min-width:22px;text-align:center;font-size:13px;font-weight:600}
.sb-ci-del{border:0;background:none;color:var(--sb-text);font-size:12px;text-decoration:underline;cursor:pointer}
.sb-ci-del:hover{color:var(--sb-dark)}
.sb-dr-empty{padding:50px 10px;text-align:center;color:var(--sb-text);font-size:14px}
.sb-dr-empty strong{display:block;margin-bottom:6px;color:var(--sb-ink);font-family:var(--sb-serif);font-size:1.5rem;font-weight:600}
.sb-dr-foot{padding:16px 20px calc(18px + env(safe-area-inset-bottom));border-top:1px solid var(--sb-line);background:#fff}
.sb-dr-foot[hidden]{display:none}
.sb-dr-total{display:flex;justify-content:space-between;margin-bottom:12px;color:var(--sb-ink);font-size:15px;font-weight:700}
.sb-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:0 20px;border:1px solid transparent;border-radius:999px;font-size:14.5px;font-weight:600;text-decoration:none;transition:background .2s,transform .2s}
.sb-btn-dark{background:var(--sb-ink);color:#fff}
.sb-btn-dark:hover{background:var(--sb-dark)}
.sb-btn-light{margin-top:8px;background:#fff;border-color:var(--sb-line);color:var(--sb-ink)}
.sb-btn-light:hover{background:var(--sb-blush)}
.sb-tabbar{display:none}

@media(max-width:1180px){.sb-icon-btn .sb-label{display:none}}

@media(max-width:900px){
  .sb-header{backdrop-filter:none}
  .sb-wrap{width:calc(100% - 28px)}
  .sb-main{grid-template-columns:auto 1fr auto;grid-template-areas:"tg br ac" "se se se";gap:10px;min-height:0;padding:10px 0 12px}
  .sb-header.is-scrolled .sb-main{min-height:0}
  .sb-menu-toggle{display:block;grid-area:tg}
  .sb-brand{grid-area:br;justify-self:start;font-size:1.45rem}
  .sb-brand img,.sb-header.is-scrolled .sb-brand img{width:40px;height:40px}
  .sb-actions{grid-area:ac}
  .sb-actions .sb-wa,.sb-actions .sb-acc,.sb-actions .sb-fav{display:none}
  .sb-search{grid-area:se;max-width:none}
  .sb-search form{height:44px}
  .sb-search button[type=submit]{display:none}
  .sb-suggest{position:fixed;top:var(--sb-hh);left:10px;right:10px;max-height:calc(100vh - var(--sb-hh) - 80px)}
  .sb-nav{position:fixed;top:var(--sb-hh);right:0;bottom:0;left:0;z-index:999;display:none;overflow-y:auto;padding:8px 18px calc(90px + env(safe-area-inset-bottom));border:0;background:#fff}
  .sb-nav.is-open{display:block}
  .sb-menu{flex-direction:column;justify-content:flex-start;gap:0}
  .sb-menu-item>a{display:block;padding:16px 6px;border-bottom:1px solid #f7edf1;font-size:14px}
  .sb-menu-item>a::after{display:none}
  .sb-menu-item.has-dropdown>a{font-weight:700}
  .sb-mega{position:static;display:none;padding:10px 0 16px;border:0;background:#fffafb;box-shadow:none;opacity:1;visibility:visible;pointer-events:auto;transform:none}
  .sb-menu-item.has-dropdown.is-open>.sb-mega{display:block}
  .sb-mega-grid{grid-template-columns:1fr;gap:0}
  .sb-mega-cat-cols{grid-template-columns:1fr;gap:0}
  .sb-mega-cats,.sb-mega-marcas,.sb-mega-side{padding:0 10px}
  .sb-mega-cat{border-bottom:1px solid var(--sb-line)}
  .sb-mega-cat-link{padding:12px 6px;font-size:13px}
  .sb-mega-sub{position:static;display:none;min-width:0;padding:0 0 8px 14px;background:transparent;border:0;border-radius:0;box-shadow:none}
  .sb-mega-cat.is-open>.sb-mega-sub{display:flex}
  .sb-mega-marcas{margin-top:10px;padding-top:10px;border-top:1px solid var(--sb-line)}
  .sb-mega-side{gap:0;margin-top:10px}
  .sb-mega-trust{margin-top:10px}
  .sb-mega-promo{margin:14px 10px 0}
  .sb-only-mobile{display:block}
  .sb-header.is-pay .sb-main{grid-template-columns:1fr auto;grid-template-areas:"br bk";padding:12px 0}
  .sb-header.is-pay .sb-secure{display:none}
  .sb-header.is-pay .sb-back{grid-area:bk}
  .sb-crumbs{width:calc(100% - 28px);padding-top:10px}
  .sb-tabbar{position:fixed;right:0;bottom:0;left:0;z-index:1500;display:grid;grid-template-columns:repeat(5,1fr);padding-bottom:env(safe-area-inset-bottom);border-top:1px solid var(--sb-line);background:rgba(255,255,255,.98);backdrop-filter:blur(8px);box-shadow:0 -4px 18px rgba(89,45,67,.07)}
  .sb-tab{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:58px;padding:6px 2px;border:0;background:none;color:var(--sb-text);font:inherit;font-size:10.5px;font-weight:600;text-decoration:none;cursor:pointer}
  .sb-tab[aria-current=page]{color:var(--sb-dark)}
  .sb-tab.sb-wa{color:#1f8f5f}
  .sb-tab .sb-badge{top:3px;left:calc(50% + 4px)}
  body.sb-has-tabbar{padding-bottom:calc(62px + env(safe-area-inset-bottom))}
  body.sb-menu-open .sb-tabbar{display:none}
}

@media(max-width:520px){
  .sb-top-bar{font-size:11px;padding:8px 38px}
}

@media(prefers-reduced-motion:reduce){
  .sb-header *,.sb-drawer,.sb-overlay,.sb-top-msg{scroll-behavior:auto!important;animation:none!important;transition:none!important}
}
`;

  /* ---------- RUTAS ---------- */

  // 🔧 FIX: base robusto. Prioriza <base href> y detecta subcarpetas conocidas.
  let base = (() => {
    try {
      const baseEl = document.querySelector('base[href]');
      if (baseEl) {
        const url = new URL(baseEl.getAttribute('href'), location.origin);
        // Si es absoluto desde el origen, usamos su pathname
        if (url.origin === location.origin && url.pathname !== '/') {
          return url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
        }
      }
    } catch (e) { /* noop */ }

    if (location.pathname.includes('/blog/') || location.pathname.includes('/legal/')) {
      return '../';
    }

    if (location.pathname.includes('/tienda/')) {
      return location.pathname.slice(0, location.pathname.indexOf('/tienda/') + 8);
    }

    return '';
  })();

  // 🔧 FIX: archivo limpio (sin query ni hash) y sin depender de .html
  const archivo = (() => {
    const seg = location.pathname.split('/').filter(Boolean).pop() || 'index.html';
    return seg;
  })();

  // 🔧 FIX: esPago robusto (acepta checkout y checkout.html, gracias y gracias.html)
  const esPago = PAGINAS_PAGO.includes(archivo) ||
                 PAGINAS_PAGO.includes(archivo.replace(/\.html?$/, '')) ||
                 PAGINAS_PAGO.includes(archivo + '.html');

  const enBlog = location.pathname.includes('/blog/');
  const enCarrito = archivo === 'carrito.html' || archivo === 'carrito' || esPago;

  // 🔧 FIX: ruta() respeta base y evita dobles slashes
  const ruta = href => {
    if (!href) return base || './';
    // Si ya es absoluta, la dejamos
    if (/^(https?:)?\/\//i.test(href) || href.startsWith('data:')) return href;
    if (base.endsWith('/') && href.startsWith('/')) return base + href.slice(1);
    return base + href;
  };

  const categoriaUrl = (categoria, subcategoria = '') => {
    const params = new URLSearchParams();
    if (categoria) params.set('categoria', categoria);
    if (subcategoria) params.set('subcategoria', subcategoria);
    return ruta('catalogo.html') + (params.toString() ? '?' + params.toString() : '');
  };

  /* ---------- UTILIDADES ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  const numero = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const limpio = String(v ?? '').replace(/[^\d,.-]/g, '').replace(',', '.');
    const n = Number(limpio);
    return Number.isFinite(n) ? n : 0;
  };

  const money = n => 'S/ ' + numero(n).toFixed(2);
  const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const svg = (d, s = 22) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  const ic = {
    buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7"/>',
    carrito: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    corazon: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    casa: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    grilla: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    candado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  };

  const waLink = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hola, quisiera información sobre sus productos')}`;

  /* ---------- CARRITO ---------- */

  // Migra los datos de la clave anterior sin sobrescribir un carrito nuevo.
  (() => {
    try {
      const actual = localStorage.getItem(CART_KEY);
      const anterior = localStorage.getItem(CART_KEY_ANTERIOR);

      if (!actual && anterior) {
        localStorage.setItem(CART_KEY, anterior);
        localStorage.removeItem(CART_KEY_ANTERIOR);
      }
    } catch (e) {
      console.warn('No se pudo migrar el carrito anterior.', e);
    }
  })();

  const leerCarrito = () => {
    try {
      const d = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      const items = Array.isArray(d) ? d : (Array.isArray(d?.items) ? d.items : []);
      return { raw: d, items: items.filter(i => i && typeof i === 'object') };
    } catch {
      return { raw: [], items: [] };
    }
  };

  const campoQty = i => ['qty', 'cantidad', 'quantity'].find(k => Object.prototype.hasOwnProperty.call(i, k)) || 'qty';
  const qtyDe = i => Math.max(0, numero(i?.qty ?? i?.cantidad ?? i?.quantity ?? 1));
  const precioDe = i => Math.max(0, numero(i?.price ?? i?.precio ?? i?.salePrice ?? i?.precioOferta));
  const nombreDe = i => i?.name ?? i?.nombre ?? i?.title ?? 'Producto';

  const fotoDe = i => {
    const f = String(i?.image ?? i?.imagen ?? i?.foto ?? i?.imageUrl ?? '');
    return /^(data:image\/|https?:\/\/|\/|\.\/|\.\.\/)/i.test(f) ? f : '';
  };

  const totales = () => {
    const { items } = leerCarrito();
    return {
      items,
      n: items.reduce((s, i) => s + qtyDe(i), 0),
      total: items.reduce((s, i) => s + precioDe(i) * qtyDe(i), 0)
    };
  };

  const guardarCarrito = items => {
    const { raw } = leerCarrito();
    const limpios = items.filter(i => i && typeof i === 'object' && qtyDe(i) > 0);

    try {
      localStorage.setItem(CART_KEY, JSON.stringify(
        Array.isArray(raw) ? limpios : { ...raw, items: limpios }
      ));
    } catch (e) {
      console.warn('No se pudo guardar el carrito.', e);
    }

    window.dispatchEvent(new Event('sb:cart'));
  };

  function envioTexto() {
    if (!ENVIO_GRATIS) return 'Skincare seleccionado';

    const { total } = totales();

    if (total >= ENVIO_GRATIS) return '<strong>¡Tienes envío gratis!</strong>';
    if (total > 0) return `Te faltan <strong>${money(ENVIO_GRATIS - total)}</strong> para el envío gratis`;

    return `Envío gratis desde <strong>${money(ENVIO_GRATIS)}</strong>`;
  }

  /* ---------- FAVORITOS / USUARIO ---------- */
  const leerFavs = () => {
    try {
      const d = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(d) ? d : [];
    } catch {
      return [];
    }
  };

  window.sbFavoritos = {
    lista: leerFavs,
    tiene: id => leerFavs().map(String).includes(String(id)),
    alternar(id) {
      const l = leerFavs().map(String);
      const s = String(id);
      const i = l.indexOf(s);

      if (i >= 0) l.splice(i, 1);
      else l.push(s);

      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(l));
      } catch (e) {}

      window.dispatchEvent(new Event('sb:fav'));
      return i < 0;
    }
  };

  const usuario = () => {
    try {
      const d = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      const n = d && (d.nombre || d.name || (typeof d === 'string' ? d : ''));
      return n ? String(n).trim().split(/\s+/)[0] : '';
    } catch {
      return '';
    }
  };

  /* ---------- FIREBASE Y BUSCADOR ---------- */
  const cargarScript = src => new Promise((resolve, reject) => {
    const url = new URL(src, document.baseURI).href;
    const existente = [...document.scripts].find(s => s.src === url);

    if (existente) {
      if (
        existente.dataset.loaded === '1' ||
        (url.includes('firebase-app') && window.firebase) ||
        (url.includes('firebase-database') && window.firebase?.database) ||
        (url.includes('firebase-config') && typeof firebaseConfig !== 'undefined')
      ) {
        resolve();
        return;
      }

      existente.addEventListener('load', resolve, { once: true });
      existente.addEventListener('error', reject, { once: true });
      return;
    }

    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = () => {
      s.dataset.loaded = '1';
      resolve();
    };
    s.onerror = () => reject(new Error(`No se pudo cargar: ${url}`));
    document.head.appendChild(s);
  });

  let promesaProductos;

  const productos = () => {
    if (promesaProductos) return promesaProductos;

    promesaProductos = (async () => {
      try {
        const espera = (promesa, ms = 8000) => Promise.race([
          promesa,
          new Promise((_, no) => setTimeout(
            () => no(new Error('Firebase no respondió (revisa databaseURL y las reglas de lectura)')),
            ms
          ))
        ]);

        const hayDb = () => typeof db !== 'undefined' && db && typeof db.ref === 'function';

        let data;

        /* 1) La página ya cargó firebase-config.js y existe la variable global db (igual que usa tienda.js) */
        if (hayDb()) {
          data = (await espera(db.ref(PRODUCTOS_RUTA).once('value'))).val();

        } else {
          const fb = 'https://www.gstatic.com/firebasejs/9.22.1/';

          if (!window.firebase) await cargarScript(fb + 'firebase-app-compat.js');
          if (!window.firebase?.database) await cargarScript(fb + 'firebase-database-compat.js');

          if (!window.firebase) throw new Error('Firebase no está disponible.');

          if (!window.firebase.apps?.length) {
            if (typeof firebaseConfig === 'undefined' && !hayDb()) {
              await cargarScript(ruta('js/firebase-config.js'));
            }

            if (typeof firebaseConfig !== 'undefined' && !window.firebase.apps?.length) {
              window.firebase.initializeApp(firebaseConfig);
            }
          }

          /* 2) firebase-config.js creó db al cargarse, o hay que usar firebase.database() */
          const base = hayDb() ? db : window.firebase.database();

          data = (await espera(base.ref(PRODUCTOS_RUTA).once('value'))).val();
        }

        if (!data) return [];

        const lista = Array.isArray(data)
          ? data.map((p, i) => [String(i), p])
          : Object.entries(data);

        return lista
          .filter(([, p]) => p && typeof p === 'object')
          .map(([id, p]) => ({
            ...p,
            id: String(p.id ?? p.productId ?? id)
          }));

      } catch (e) {
        console.warn('[SkinBri] No se pudieron cargar los productos:', e && e.message ? e.message : e);
        promesaProductos = null;
        return [];
      }
    })();

    return promesaProductos;
  };

  /* Lo usan catalogo.html, index.html y js/tienda.js */
  window.sbProductos = productos;

  /* ---------- COMPONENTES DEL HEADER ---------- */
  const activo = m => m.match
    ? location.pathname.includes(m.match)
    : (!enBlog && archivo === m.href.split('?')[0]);

  const itemMenu = (m, i) => {
    const link = `<a href="${ruta(m.href)}"${activo(m) ? ' aria-current="page"' : ''}${m.mega ? ` aria-haspopup="true" aria-expanded="false" aria-controls="sb-mega-${i}" data-mega-trigger` : ''}>${esc(m.t)}${m.mega ? '<span class="sb-caret" aria-hidden="true"></span>' : ''}</a>`;

    if (!m.mega) return `<li class="sb-menu-item">${link}</li>`;

    const mitad = Math.ceil(m.mega.cols.length / 2);
    const colsA = m.mega.cols.slice(0, mitad);
    const colsB = m.mega.cols.slice(mitad);

    const renderCat = (c, idx) => `
      <li class="sb-mega-cat" data-cat="${idx}">
        <a class="sb-mega-cat-link" href="${categoriaUrl(c.id)}">
          <span>${esc(c.nombre)}</span>
          <svg class="sb-mega-cat-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
        </a>
        <div class="sb-mega-sub" role="group" aria-label="Subcategorías de ${esc(c.nombre)}">
          ${c.subcategorias.map(([t, sub]) => `<a href="${categoriaUrl(c.id, sub)}">${esc(t)}</a>`).join('')}
          <a class="sb-mega-sub-all" href="${categoriaUrl(c.id)}">Ver todo ${esc(c.nombre)} →</a>
        </div>
      </li>`;

    const cats = `
      <div class="sb-mega-cats">
        <p class="sb-mega-eyebrow">Categorías</p>
        <div class="sb-mega-cat-cols">
          <ul class="sb-mega-cat-list">${colsA.map(renderCat).join('')}</ul>
          <ul class="sb-mega-cat-list">${colsB.map((c, k) => renderCat(c, k + mitad)).join('')}</ul>
        </div>
      </div>`;

    const marcas = `
      <div class="sb-mega-marcas">
        <p class="sb-mega-eyebrow">Marcas</p>
        <ul class="sb-mega-marca-list">
          ${MARCAS.map(([n, h]) => `<li><a href="${ruta(h)}">${esc(n)}</a></li>`).join('')}
        </ul>
        <a class="sb-mega-ver-todo" href="${ruta('catalogo.html?categoria=marcas')}">
          Ver todas las marcas
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </a>
      </div>`;

    const destacados = [
      ['Más vendidos', 'catalogo.html?orden=mas-vendidos'],
      ['Nuevos ingresos', 'catalogo.html?orden=nuevos'],
      ['Ofertas', 'catalogo.html?orden=ofertas'],
      ['Packs y sets', 'catalogo.html?orden=packs'],
      ['Guía de rutina', 'rutina.html']
    ];

    const side = `
      <div class="sb-mega-side">
        <div class="sb-mega-links">
          <p class="sb-mega-eyebrow">Destacados</p>
          <ul class="sb-mega-link-list">
            ${destacados.map(([t, h]) => `<li><a href="${ruta(h)}">${esc(t)}</a></li>`).join('')}
          </ul>
          <a class="sb-mega-ver-todo" href="${ruta('catalogo.html')}">
            Ver todo el catálogo
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </a>
        </div>
        <div class="sb-mega-trust">
          <p class="sb-mega-eyebrow">Compra con confianza</p>
          <ul>
            <li><span class="sb-mega-ico" aria-hidden="true">✦</span> Envío gratis desde S/ 150</li>
            <li><span class="sb-mega-ico" aria-hidden="true">✦</span> Productos 100% originales</li>
            <li><span class="sb-mega-ico" aria-hidden="true">✦</span> Asesoría por WhatsApp</li>
          </ul>
        </div>
      </div>`;

    const p = m.mega.promo;

    const promo = `
      <a class="sb-mega-promo" href="${ruta(p.href)}">
        <span class="sb-mega-promo-glow" aria-hidden="true"></span>
        <span class="sb-mega-promo-tag">Recomendado</span>
        <span class="sb-mega-promo-title">${esc(p.txt)}</span>
        <span class="sb-mega-promo-text">Responde 4 preguntas y te armamos una rutina según tu tipo de piel.</span>
        <span class="sb-mega-promo-cta">
          ${esc(p.btn)}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6-6-6 6"/></svg>
        </span>
      </a>`;

    return `
      <li class="sb-menu-item has-dropdown" data-mega="${i}">
        ${link}
        <div class="sb-mega" id="sb-mega-${i}">
          <div class="sb-wrap">
            <div class="sb-mega-grid">
              ${cats} ${marcas} ${side} ${promo}
            </div>
          </div>
        </div>
      </li>`;
  };

  const cabeceraNormal = () => `
    <div class="sb-top-bar" id="sb-top">
      <p class="sb-top-msg" aria-live="off"></p>
      <button class="sb-top-close" type="button" aria-label="Cerrar aviso">&times;</button>
    </div>
    <header class="sb-header" id="sb-header">
      <div class="sb-wrap sb-main">
        <button class="sb-menu-toggle" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="sb-nav"><span></span><span></span><span></span></button>
        <a class="sb-brand" href="${ruta('index.html')}" aria-label="Inicio">
          <img src="${ruta('logo.png')}" alt="" width="49" height="49"><span>SkinBri Shop</span>
        </a>
        <div class="sb-search" id="sb-search">
          <form action="${ruta('catalogo.html')}" method="get" role="search" autocomplete="off">
            ${svg(ic.buscar, 20)}
            <label class="sb-sr" for="sb-q">Buscar productos</label>
            <input id="sb-q" name="q" type="search" placeholder="Busca sérum, protector solar…" role="combobox" aria-expanded="false" aria-controls="sb-suggest" aria-autocomplete="list">
            <button type="submit">Buscar</button>
          </form>
          <div class="sb-suggest" id="sb-suggest" role="listbox" hidden></div>
        </div>
        <div class="sb-actions">
          <a class="sb-icon-btn sb-wa" href="${waLink}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">${svg(ic.chat)}<span class="sb-label">WhatsApp</span></a>
          <a class="sb-icon-btn sb-acc" href="${ruta('cuenta.html')}" aria-label="Mi cuenta">${svg(ic.usuario)}<span class="sb-label" data-acc>Ingresar</span></a>
          <a class="sb-icon-btn sb-fav" href="${ruta('catalogo.html?favoritos=1')}" aria-label="Favoritos">${svg(ic.corazon)}<span class="sb-badge" data-fav hidden>0</span></a>
          <a class="sb-icon-btn sb-cart-link" href="${ruta('carrito.html')}" aria-label="Ver carrito" data-cart>${svg(ic.carrito)}<span class="sb-badge" data-count hidden>0</span></a>
        </div>
      </div>
      <nav class="sb-nav" id="sb-nav" aria-label="Menú principal">
        <div class="sb-wrap">
          <ul class="sb-menu">
            ${MENU.map(itemMenu).join('')}
            <li class="sb-menu-item sb-only-mobile"><a href="${waLink}" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            <li class="sb-menu-item sb-only-mobile"><a href="${ruta('cuenta.html')}">Mi cuenta</a></li>
            <li class="sb-menu-item sb-only-mobile"><a href="${ruta('catalogo.html?favoritos=1')}">Favoritos</a></li>
          </ul>
        </div>
      </nav>
    </header>`;

  const cabeceraPago = () => `
    <header class="sb-header is-pay" id="sb-header">
      <div class="sb-wrap sb-main">
        <a class="sb-brand" href="${ruta('index.html')}" aria-label="Inicio">
          <img src="${ruta('logo.png')}" alt="" width="49" height="49"><span>SkinBri Shop</span>
        </a>
        <span class="sb-secure">${svg(ic.candado, 18)} Pago seguro</span>
        ${archivo === 'gracias.html' || archivo === 'gracias'
          ? `<a class="sb-back" href="${ruta('catalogo.html')}">Seguir comprando</a>`
          : `<a class="sb-back" href="${ruta('carrito.html')}">&larr; Volver al carrito</a>`}
      </div>
    </header>`;

  const drawerHTML = () => `
    <div class="sb-overlay" id="sb-overlay"></div>
    <aside class="sb-drawer" id="sb-drawer" role="dialog" aria-modal="true" aria-label="Tu carrito" aria-hidden="true">
      <div class="sb-dr-head">
        <h2>Tu carrito</h2>
        <button class="sb-dr-close" type="button" aria-label="Cerrar carrito">&times;</button>
      </div>
      <div class="sb-dr-ship" id="sb-dr-ship" hidden></div>
      <div class="sb-dr-body" id="sb-dr-body"></div>
      <div class="sb-dr-foot" id="sb-dr-foot" hidden>
        <div class="sb-dr-total"><span>Subtotal</span><span id="sb-dr-total">S/ 0.00</span></div>
        <a class="sb-btn sb-btn-dark" href="${ruta('checkout.html')}">Ir a pagar</a>
        <a class="sb-btn sb-btn-light" href="${ruta('carrito.html')}">Ver carrito</a>
      </div>
    </aside>`;

  const tabbarHTML = () => `
    <nav class="sb-tabbar" aria-label="Navegación rápida">
      <a class="sb-tab" href="${ruta('index.html')}"${archivo === 'index.html' && !enBlog ? ' aria-current="page"' : ''}>${svg(ic.casa, 21)}Inicio</a>
      <a class="sb-tab" href="${ruta('catalogo.html')}"${archivo === 'catalogo.html' ? ' aria-current="page"' : ''}>${svg(ic.grilla, 21)}Catálogo</a>
      <button class="sb-tab" type="button" data-tab-search>${svg(ic.buscar, 21)}Buscar</button>
      <a class="sb-tab sb-wa" href="${waLink}" target="_blank" rel="noopener noreferrer">${svg(ic.chat, 21)}WhatsApp</a>
      <a class="sb-tab" href="${ruta('carrito.html')}" data-cart>${svg(ic.carrito, 21)}Carrito<span class="sb-badge" data-count hidden>0</span></a>
    </nav>`;

  const migas = () => {
    if (esPago || archivo === '404.html' || (archivo === 'index.html' && !enBlog)) return null;

    const h1 = () => (
      document.querySelector('main h1') ||
      document.querySelector('h1')
    )?.textContent;

    const casa = ['Inicio', ruta('index.html')];

    if (enBlog) {
      const esIndice = archivo === 'index.html' || archivo === '';
      return esIndice
        ? [casa, ['Blog', null]]
        : [casa, ['Blog', ruta('blog/')], [(h1() || 'Artículo').trim(), null]];
    }

    const nombre = PAGINAS[archivo];
    if (!nombre) return null;

    if (archivo === 'producto.html') {
      return [casa, ['Catálogo', ruta('catalogo.html')], [(h1() || 'Producto').trim(), null]];
    }

    return [casa, [nombre, null]];
  };

  const migasHTML = lista => `
    <nav class="sb-crumbs" aria-label="Ruta de navegación">
      <ol>${lista.map(([t, h]) =>
        h
          ? `<li><a href="${h}">${esc(t)}</a></li>`
          : `<li><span aria-current="page">${esc(t)}</span></li>`
      ).join('')}</ol>
    </nav>`;

  /* ---------- MONTAJE ---------- */
  const montar = () => {
    if (!document.getElementById('sb-estilos')) {
      const st = document.createElement('style');
      st.id = 'sb-estilos';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    let cont =
      document.getElementById('site-header') ||
      document.getElementById('header') ||
      document.querySelector('[data-sb-header]');

    if (!cont) {
      cont = document.createElement('div');
      cont.id = 'site-header';
      document.body.insertBefore(cont, document.body.firstChild);
    }

    if (cont.dataset.sbListo === '1') return;

    cont.dataset.sbListo = '1';
    cont.classList.add('sb-header-mount');

    const lista = migas();

    cont.innerHTML = `
      <a class="sb-skip" href="#contenido">Saltar al contenido</a>
      ${esPago ? cabeceraPago() : cabeceraNormal()}
      ${lista ? migasHTML(lista) : ''}
    `;

    if (!esPago) {
      if (!document.getElementById('sb-drawer')) {
        document.body.insertAdjacentHTML('beforeend', drawerHTML());
      }

      if (!document.querySelector('.sb-tabbar')) {
        document.body.insertAdjacentHTML('beforeend', tabbarHTML());
      }

      document.body.classList.add('sb-has-tabbar');
    }

    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];

    const header = $('#sb-header');

    // 🔧 FIX: guardas defensivas. Si falta el .sb-skip, no reventamos.
    const skip = $('.sb-skip', cont);
    if (skip) {
      skip.addEventListener('click', e => {
        const t = document.getElementById('contenido') || $('main');
        if (!t) return;

        e.preventDefault();
        t.setAttribute('tabindex', '-1');
        t.focus();
        t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    const medir = () => {
      if (!header) return;
      document.documentElement.style.setProperty(
        '--sb-hh',
        header.getBoundingClientRect().bottom + 'px'
      );
    };

    const alBajar = () => {
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 40);
      medir();
    };

    window.addEventListener('scroll', alBajar, { passive: true });
    window.addEventListener('resize', medir);
    alBajar();

    if ('ResizeObserver' in window && header) {
      new ResizeObserver(medir).observe(header);
    }

    const pintar = () => {
      const { n } = totales();

      $$('[data-count]').forEach(b => {
        b.textContent = n > 99 ? '99+' : n;
        b.hidden = !n;
      });

      const f = leerFavs().length;

      $$('[data-fav]').forEach(b => {
        b.textContent = f > 99 ? '99+' : f;
        b.hidden = !f;
      });

      const u = usuario();
      const a = $('[data-acc]');

      if (a) a.textContent = u ? `Hola, ${u}` : 'Ingresar';
    };

    pintar();

    window.addEventListener('storage', e => {
      if ([CART_KEY, CART_KEY_ANTERIOR, FAV_KEY, USER_KEY].includes(e.key)) {
        pintar();
        if (!esPago) dibujarDrawer();
      }
    });

    window.addEventListener('sb:fav', pintar);

    window.sbActualizarCarrito = () => {
      window.dispatchEvent(new Event('sb:cart'));
    };

    window.addEventListener('sb:cart', () => {
      pintar();

      if (!esPago) {
        dibujarDrawer();
      }
    });

    // El checkout utiliza una cabecera simplificada.
    // No tiene anuncios, menú, buscador ni mini carrito.
    // Se sale antes de consultar elementos que no existen allí.
    if (esPago) return;

    /* ---------- ANUNCIOS ---------- */
    const top = $('#sb-top');
    const msg = top ? $('.sb-top-msg', top) : null;

    let k = 0;
    let timer;

    const mensajeAnuncio = () => {
      if (msg) msg.innerHTML = ANUNCIOS[k]();
    };

    const rotar = () => {
      if (!msg || top.hidden) return;

      msg.classList.add('is-out');

      setTimeout(() => {
        k = (k + 1) % ANUNCIOS.length;
        mensajeAnuncio();
        msg.classList.remove('is-out');
      }, 350);
    };

    try {
      if (sessionStorage.getItem('sb-top-off') && top) top.hidden = true;
    } catch (e) {}

    mensajeAnuncio();

    const iniciar = () => {
      clearInterval(timer);

      if (
        top && !top.hidden &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        timer = setInterval(rotar, 5000);
      }
    };

    iniciar();

    if (top) {
      top.addEventListener('mouseenter', () => clearInterval(timer));
      top.addEventListener('mouseleave', iniciar);

      const cerrarTop = $('.sb-top-close', top);
      if (cerrarTop) {
        cerrarTop.addEventListener('click', () => {
          top.hidden = true;
          clearInterval(timer);
          medir();

          try {
            sessionStorage.setItem('sb-top-off', '1');
          } catch (e) {}
        });
      }
    }

    /* ---------- MENÚ ---------- */
    const toggle = $('.sb-menu-toggle');
    const nav = $('#sb-nav');

    const menu = abrir => {
      if (!toggle || !nav) return;

      medir();

      toggle.setAttribute('aria-expanded', String(abrir));
      toggle.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');

      nav.classList.toggle('is-open', abrir);
      document.body.classList.toggle('sb-menu-open', abrir);

      if (!abrir) {
        $$('.has-dropdown', nav).forEach(li => {
          li.classList.remove('is-open');

          const a = $(':scope > a', li);
          if (a) a.setAttribute('aria-expanded', 'false');
        });

        $$('.sb-mega-cat', nav).forEach(cat => {
          cat.classList.remove('is-open');
        });
      }
    };

    if (toggle) {
      toggle.addEventListener('click', () => {
        menu(toggle.getAttribute('aria-expanded') !== 'true');
      });
    }

    /* Catálogo: primer toque abre; segundo toque navega al catálogo. */
    $$('.has-dropdown > a', nav).forEach(a => {
      a.addEventListener('click', e => {
        if (!window.matchMedia('(max-width: 900px)').matches) return;

        const li = a.parentElement;

        if (!li.classList.contains('is-open')) {
          e.preventDefault();
          li.classList.add('is-open');
          a.setAttribute('aria-expanded', 'true');
        } else {
          li.classList.remove('is-open');
          a.setAttribute('aria-expanded', 'false');

          $$('.sb-mega-cat', li).forEach(cat => {
            cat.classList.remove('is-open');
          });
        }
      });
    });

    /* Categorías: primer toque despliega; segundo toque abre la categoría. */
    $$('.sb-mega-cat-link', nav).forEach(a => {
      a.addEventListener('click', e => {
        if (!window.matchMedia('(max-width: 900px)').matches) return;

        const cat = a.closest('.sb-mega-cat');
        if (!cat) return;

        if (!cat.classList.contains('is-open')) {
          e.preventDefault();
          cat.classList.add('is-open');
        }
      });
    });

    if (nav) {
      nav.addEventListener('click', e => {
        if (!e.defaultPrevented && e.target.closest('a')) {
          menu(false);
        }
      });
    }

    document.addEventListener('click', e => {
      if (
        document.body.classList.contains('sb-menu-open') &&
        !e.target.closest('#sb-nav') &&
        !e.target.closest('.sb-menu-toggle')
      ) {
        menu(false);
      }
    });

    const cambioPantalla = window.matchMedia('(min-width: 901px)');
    const resetMenu = () => menu(false);

    if (cambioPantalla.addEventListener) {
      cambioPantalla.addEventListener('change', resetMenu);
    } else {
      cambioPantalla.addListener(resetMenu);
    }

    /* ---------- BUSCADOR ---------- */
    const input = $('#sb-q');
    const caja = $('#sb-suggest');

    let sel = -1;
    let token = 0;
    let espera;

    const abrirCaja = v => {
      if (!caja || !input) return;
      caja.hidden = !v;
      input.setAttribute('aria-expanded', String(v));

      if (!v) {
        sel = -1;
        input.removeAttribute('aria-activedescendant');
      }
    };

    const populares = () => `
      <p class="sb-sg-title">Búsquedas populares</p>
      <div class="sb-chips">
        ${POPULARES.map(p =>
          `<a class="sb-chip" href="${ruta('catalogo.html')}?q=${encodeURIComponent(p)}">${esc(p)}</a>`
        ).join('')}
      </div>`;

    const textoProducto = p => [
      p.name, p.nombre, p.title, p.titulo,
      p.brand, p.marca, p.brandName,
      p.category, p.categoria, p.categoriaNombre,
      p.description, p.descripcion, p.detalle,
      p.ingredients, p.ingredientes,
      p.tags, p.etiquetas, p.keywords,
      p.sku, p.code, p.codigo, p.type, p.tipo
    ].flat().filter(Boolean).join(' ');

    const resultados = (q, listaProductos) => {
      const terminos = norm(q).split(/\s+/).filter(Boolean);

      const hit = listaProductos.filter(p => {
        const texto = norm(textoProducto(p));
        return terminos.every(w => texto.includes(w));
      }).slice(0, 5);

      const filas = hit.map(p => {
        const imagen = p.image || p.imagen || p.foto || p.imageUrl || '';
        const segura = /^(data:image\/|https?:\/\/|\/|\.\/|\.\.\/)/i.test(String(imagen));

        const f = segura
          ? ` style="background-image:url('${esc(imagen)}')"`
          : '';

        const nombre = p.name || p.nombre || p.title || p.titulo || 'Producto';
        const categoria = p.category || p.categoria || p.brand || p.marca || 'Ver producto';
        const precio = p.price ?? p.precio ?? p.salePrice ?? p.precioOferta;

        return `
          <a class="sb-sg-item" role="option" href="${ruta('producto.html')}?id=${encodeURIComponent(p.id)}">
            <span class="sb-sg-img"${f}></span>
            <span class="sb-sg-txt">
              <strong>${esc(nombre)}</strong>
              <small>${esc(categoria)}</small>
            </span>
            <span class="sb-sg-price">${money(precio)}</span>
          </a>`;
      }).join('');

      const todos = `
        <a class="sb-sg-all" href="${ruta('catalogo.html')}?q=${encodeURIComponent(q)}">
          Ver todos los resultados para “${esc(q)}”
        </a>`;

      return hit.length
        ? `<p class="sb-sg-title">Productos</p>${filas}${todos}`
        : `<p class="sb-sg-empty">No encontramos “${esc(q)}”. Prueba con otra palabra.</p>${todos}`;
    };

    const buscar = async () => {
      if (!input || !caja) return;

      const q = input.value.trim();
      const mi = ++token;

      if (!q) {
        caja.innerHTML = populares();
        abrirCaja(true);
        return;
      }

      caja.innerHTML = '<p class="sb-sg-empty">Buscando…</p>';
      abrirCaja(true);

      const listaProductos = await productos();

      if (mi !== token) return;

      caja.innerHTML = resultados(q, listaProductos);
      sel = -1;
    };

    if (input) {
      input.addEventListener('focus', buscar);

      input.addEventListener('input', () => {
        clearTimeout(espera);
        espera = setTimeout(buscar, 180);
      });

      input.addEventListener('keydown', e => {
        if (!caja) return;

        const filas = $$('.sb-sg-item', caja);

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          if (!filas.length) return;

          e.preventDefault();

          sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + filas.length) % filas.length;

          filas.forEach((f, i) => {
            f.classList.toggle('is-sel', i === sel);

            if (i === sel) {
              input.setAttribute('aria-activedescendant', `sb-result-${i}`);
              f.id = `sb-result-${i}`;
              f.scrollIntoView({ block: 'nearest' });
            }
          });

        } else if (e.key === 'Enter' && sel >= 0 && filas[sel]) {
          e.preventDefault();
          location.href = filas[sel].href;

        } else if (e.key === 'Escape') {
          abrirCaja(false);
          input.blur();
        }
      });
    }

    document.addEventListener('click', e => {
      if (!e.target.closest('#sb-search') && !e.target.closest('[data-tab-search]')) {
        abrirCaja(false);
      }
    });

    const botonBuscarMovil = $('[data-tab-search]');

    if (botonBuscarMovil && input) {
      botonBuscarMovil.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        menu(false);
        setTimeout(() => input.focus(), 50);
      });
    }

    /* ---------- MINI CARRITO ---------- */
    const overlay = $('#sb-overlay');
    const dr = $('#sb-drawer');

    let origen = null;

    const abrirDrawer = abrir => {
      if (!dr || !overlay) return;

      dr.classList.toggle('is-open', abrir);
      overlay.classList.toggle('is-open', abrir);
      document.body.classList.toggle('sb-drawer-open', abrir);

      dr.setAttribute('aria-hidden', String(!abrir));

      if (abrir) {
        origen = document.activeElement;
        dibujarDrawer();
        const cerrar = $('.sb-dr-close', dr);
        if (cerrar) cerrar.focus();
      } else if (origen?.focus) {
        origen.focus();
      }
    };

    function dibujarDrawer() {
      const { items, total } = totales();

      const body = $('#sb-dr-body');
      const foot = $('#sb-dr-foot');
      const ship = $('#sb-dr-ship');

      if (!body || !foot || !ship) return;

      if (!items.length) {
        body.innerHTML = `
          <div class="sb-dr-empty">
            <strong>Tu carrito está vacío</strong>
            Agrega productos para verlos aquí.
            <br><br>
            <a class="sb-btn sb-btn-dark" href="${ruta('catalogo.html')}">Ver catálogo</a>
          </div>`;

        foot.hidden = true;
        ship.hidden = true;
        return;
      }

      body.innerHTML = items.map((i, idx) => {
        const foto = fotoDe(i);
        const f = foto ? ` style="background-image:url('${esc(foto)}')"` : '';

        return `
          <div class="sb-ci" data-i="${idx}">
            <div class="sb-ci-img"${f}></div>
            <div>
              <p class="sb-ci-name">${esc(nombreDe(i))}</p>
              <span class="sb-ci-price">${money(precioDe(i))}</span>
              <div class="sb-qty">
                <button type="button" data-q="-1" aria-label="Quitar uno">−</button>
                <span>${qtyDe(i)}</span>
                <button type="button" data-q="1" aria-label="Agregar uno">+</button>
              </div>
            </div>
            <button class="sb-ci-del" type="button" data-del>Quitar</button>
          </div>`;
      }).join('');

      foot.hidden = false;
      const totalEl = $('#sb-dr-total');
      if (totalEl) totalEl.textContent = money(total);

      if (ENVIO_GRATIS) {
        const falta = ENVIO_GRATIS - total;
        const pct = Math.min(100, Math.round(total / ENVIO_GRATIS * 100));

        ship.hidden = false;
        ship.innerHTML = `
          ${falta > 0
            ? `Te faltan <strong>${money(falta)}</strong> para el envío gratis`
            : '<strong>¡Tienes envío gratis!</strong>'}
          <div class="sb-bar${falta <= 0 ? ' is-full' : ''}">
            <i style="width:${pct}%"></i>
          </div>`;
      } else {
        ship.hidden = true;
      }
    }

    if (dr) {
      dr.addEventListener('click', e => {
        const fila = e.target.closest('.sb-ci');
        if (!fila) return;

        const { items } = leerCarrito();
        const i = Number(fila.dataset.i);
        const it = items[i];

        if (!it) return;

        if (e.target.closest('[data-del]')) {
          items.splice(i, 1);
        } else {
          const q = e.target.closest('[data-q]');
          if (!q) return;

          const nuevo = qtyDe(it) + Number(q.dataset.q);

          if (nuevo < 1) {
            items.splice(i, 1);
          } else {
            it[campoQty(it)] = nuevo;
          }
        }

        guardarCarrito(items);
      });
    }

    if (overlay) overlay.addEventListener('click', () => abrirDrawer(false));

    if (dr) {
      const cerrar = $('.sb-dr-close', dr);
      if (cerrar) cerrar.addEventListener('click', () => abrirDrawer(false));
    }

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (dr && dr.classList.contains('is-open')) abrirDrawer(false);
        menu(false);
        abrirCaja(false);
      }

      if (e.key === 'Tab' && dr && dr.classList.contains('is-open')) {
        const focos = $$(
          'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])',
          dr
        ).filter(el => el.offsetParent !== null);

        if (!focos.length) return;

        const primero = focos[0];
        const ultimo = focos[focos.length - 1];

        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      }
    });

    $$('[data-cart]').forEach(a => {
      a.addEventListener('click', e => {
        if (enCarrito) return;

        e.preventDefault();
        menu(false);
        abrirDrawer(true);
      });
    });

    window.sbAbrirCarrito = () => abrirDrawer(true);

    dibujarDrawer();

    /* ---------- ACTUALIZACIÓN DE MIGAS ---------- */
    const crumb = $('.sb-crumbs [aria-current]');

    if (crumb && (archivo === 'producto.html' || enBlog)) {
      const h = $('main h1') || $('h1');

      const ponerTitulo = () => {
        const t = h?.textContent.trim();
        if (t) crumb.textContent = t;
      };

      if (h) {
        ponerTitulo();

        new MutationObserver(ponerTitulo).observe(h, {
          childList: true,
          characterData: true,
          subtree: true
        });
      }
    }
  };

  /* ---------- INICIO ---------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montar, { once: true });
  } else {
    montar();
  }

  /* ---------- API GLOBAL ---------- */
  window.SkinBriHeader = {
    categorias: CATEGORIAS,
    marcas: MARCAS,
    categoriaUrl,
    leerCarrito,
    guardarCarrito,
    leerFavoritos: leerFavs,
    money,
    actualizar: () => window.dispatchEvent(new Event('sb:cart')),

  };
  
    cargarScript(ruta('js/bri-chat.js')).catch(error => {
    console.error('[SkinBri] No se pudo cargar Bri Beauty AI:', error);
});
})();
