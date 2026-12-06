/*
 * Anuncios de Google AdSense en espacios fijos y no intrusivos:
 * un bloque bajo el juego y otro lateral en pantallas anchas.
 * Sin pop-ups, sin intersticiales y nada encima del tablero.
 *
 * Mientras ADSENSE_CLIENT esté vacío no se carga ningún script de anuncios
 * y los espacios siguen ocultos.
 */
(function () {
  'use strict';

  const ADSENSE_CLIENT = ''; // p. ej. 'ca-pub-1234567890123456'
  const SLOTS = {
    below: '', // ID del bloque de anuncio bajo el juego
    side: '',  // ID del bloque de anuncio lateral
  };
  const SIDE_MEDIA = '(min-width: 1100px)'; // debe coincidir con styles.css

  if (!ADSENSE_CLIENT) return;

  const boxes = [...document.querySelectorAll('[data-ad]')].filter((box) => {
    if (!SLOTS[box.dataset.ad]) return false;
    // Un bloque oculto por CSS no tiene ancho y AdSense lo rechaza.
    return box.dataset.ad !== 'side' || window.matchMedia(SIDE_MEDIA).matches;
  });
  if (!boxes.length) return;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT;
  document.head.appendChild(script);

  for (const box of boxes) {
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.dataset.adClient = ADSENSE_CLIENT;
    ins.dataset.adSlot = SLOTS[box.dataset.ad];
    if (box.dataset.ad === 'below') {
      ins.dataset.adFormat = 'horizontal';
      ins.dataset.fullWidthResponsive = 'true';
    } else {
      ins.dataset.adFormat = 'vertical';
    }
    box.appendChild(ins);
    box.hidden = false;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }
})();
