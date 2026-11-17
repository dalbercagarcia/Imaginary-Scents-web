// Imaginary Scents — Estadísticas (Google Analytics 4)
// Pega aquí tu ID de medición (formato G-XXXXXXXXXX). Mientras diga "G-XXXXXXXXXX", no envía nada.
const GA_ID = 'G-W1YRHYF55J';

(function () {
  const activo = /^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== 'G-XXXXXXXXXX';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  if (activo) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    gtag('js', new Date());
    gtag('config', GA_ID);
  }

  function evento(nombre, datos) {
    if (activo) gtag('event', nombre, datos || {});
  }
  window.__evento = evento; // para pruebas

  // 1) Clic en un perfume: abrir "Ver notas"
  const abrirNotasOriginal = window.abrirNotas;
  if (typeof abrirNotasOriginal === 'function') {
    window.abrirNotas = function (productId) {
      const p = (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).find((x) => x.id === productId);
      evento('ver_perfume', { item_id: productId, item_name: p ? p.nombre : productId, item_brand: p ? p.marca : '' });
      return abrirNotasOriginal.apply(this, arguments);
    };
  }

  // 2) Agregar al carrito (perfume suelto o pack)
  const addOriginal = window.addToCart;
  if (typeof addOriginal === 'function') {
    window.addToCart = function (product, variante) {
      evento('add_to_cart', { item_id: product.id, item_name: product.nombre, item_brand: product.marca, ml: variante.ml, value: variante.precio, currency: 'PEN' });
      return addOriginal.apply(this, arguments);
    };
  }
  const addPackOriginal = window.addPackToCart;
  if (typeof addPackOriginal === 'function') {
    window.addPackToCart = function (marca, ml) {
      evento('add_to_cart', { item_id: 'pack-' + marca, item_name: 'Pack ' + marca, item_brand: marca, ml: ml, currency: 'PEN' });
      return addPackOriginal.apply(this, arguments);
    };
  }

  // 3) Pedido enviado por WhatsApp desde el carrito (lo contrario a un carrito abandonado)
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('checkout-whatsapp');
    if (!btn) return;
    btn.addEventListener('click', () => {
      let cart = [];
      try { cart = getCart(); } catch (e) { return; }
      if (!cart.length) return;
      evento('pedido_whatsapp', { value: getCartTotal(cart), currency: 'PEN', items: cart.length });
    }, true);
  });
})();
