/* CarRo Automarcas — front-end do site público
   Busca configurações e catálogo na API e monta as partes dinâmicas. */
(function () {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var onlyDigits = function (s) { return String(s || '').replace(/\D/g, ''); };

  // ── Menu mobile ───────────────────────────────────────────────────────────
  function setupNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    function close() {
      document.body.classList.remove('nav-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = document.body.classList.toggle('nav-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    document.querySelectorAll('[data-nav-close]').forEach(function (el) {
      el.addEventListener('click', close);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  // ── Imagens dos slots fixos ───────────────────────────────────────────────
  function applySlot(name, url) {
    document.querySelectorAll('[data-img="' + name + '"]').forEach(function (el) {
      if (url) {
        el.style.backgroundImage = 'url("' + encodeURI(url) + '")';
        el.setAttribute('data-empty', 'false');
      } else {
        el.style.backgroundImage = '';
        el.setAttribute('data-empty', 'true');
      }
    });
  }

  // ── Configurações do site ─────────────────────────────────────────────────
  function applySite(site) {
    document.querySelectorAll('[data-field]').forEach(function (el) {
      var key = el.getAttribute('data-field');
      if (site[key] != null && site[key] !== '') el.textContent = site[key];
    });

    var tel = onlyDigits(site.telefone);
    document.querySelectorAll('[data-field-link="telefone"]').forEach(function (el) {
      if (site.telefone) el.textContent = site.telefone;
      if (el.hasAttribute('data-tel')) el.setAttribute('href', 'tel:+55' + tel);
    });

    // Instagram → link
    document.querySelectorAll('[data-ig]').forEach(function (el) {
      var handle = String(site.instagram || '').replace(/^@/, '').trim();
      if (handle) el.setAttribute('href', 'https://instagram.com/' + handle);
    });

    // WhatsApp
    var wpp = onlyDigits(site.whatsapp) || (tel ? '55' + tel : '');
    document.querySelectorAll('[data-wa]').forEach(function (el) {
      var msg = el.getAttribute('data-wa-text') || 'Olá!';
      var href = wpp
        ? 'https://wa.me/' + wpp + '?text=' + encodeURIComponent(msg)
        : (tel ? 'tel:+55' + tel : '#');
      el.setAttribute('href', href);
      if (wpp) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); }
    });

    // Mapa
    document.querySelectorAll('[data-map]').forEach(function (el) {
      var url = site.mapaUrl;
      if (!url && site.endereco) {
        url = 'https://www.google.com/maps/search/?api=1&query=' +
          encodeURIComponent(site.endereco + ' ' + (site.cidade || ''));
      }
      if (url) el.setAttribute('href', url);
    });

    applySlot('hero', site.imagens && site.imagens.hero);
    applySlot('vender', site.imagens && site.imagens.vender);
    applySlot('fachada', site.imagens && site.imagens.fachada);

    window.__carroSite = site;
  }

  // ── Catálogo ──────────────────────────────────────────────────────────────
  function waHref(text) {
    var site = window.__carroSite || {};
    var wpp = onlyDigits(site.whatsapp) || (site.telefone ? '55' + onlyDigits(site.telefone) : '');
    return wpp ? 'https://wa.me/' + wpp + '?text=' + encodeURIComponent(text) : '#contato';
  }

  function carCard(car, mostrarPreco) {
    var media = car.imagem
      ? '<div class="img-slot" data-empty="false" style="background-image:url(\'' + encodeURI(car.imagem) + '\')"></div>'
      : '<div class="img-slot" data-empty="true" data-label="' + esc(car.modelo || 'Foto do veículo') + '"></div>';

    var tag = car.tag
      ? '<span class="car__tag"><span>' + esc(car.tag) + '</span></span>' : '';

    var specs = (car.especificacoes || []).map(function (e) {
      return '<span class="car__spec">' + esc(e) + '</span>';
    }).join('');

    var preco = mostrarPreco && car.preco ? esc(car.preco) : 'Sob consulta';

    var msg = 'Olá! Tenho interesse no ' + (car.modelo || 'veículo') +
      (car.versao ? ' ' + car.versao : '') + '. Ainda está disponível?';

    return '<article class="car">' +
      '<div class="car__media">' + media + tag + '</div>' +
      '<div class="car__body">' +
        '<div style="display:flex;flex-direction:column;gap:5px;">' +
          '<h3 class="car__name">' + esc(car.modelo) + '</h3>' +
          (car.versao ? '<span class="car__version">' + esc(car.versao) + '</span>' : '') +
        '</div>' +
        (specs ? '<div class="car__specs">' + specs + '</div>' : '') +
        '<div class="car__foot">' +
          '<span class="car__price">' + preco + '</span>' +
          '<a class="car__link" target="_blank" rel="noopener" href="' + waHref(msg) + '">Falar sobre este →</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderCars(cars, site) {
    var grid = document.querySelector('[data-cars]');
    if (!grid) return;
    if (!cars.length) {
      grid.innerHTML = '<div class="cars-empty">Nenhum veículo em destaque no momento. Fale com a gente no WhatsApp para ver o estoque completo.</div>';
      return;
    }
    var mostrarPreco = site.precoVisivel !== false;
    grid.innerHTML = cars.map(function (c) { return carCard(c, mostrarPreco); }).join('');
  }

  // ── Inicialização ─────────────────────────────────────────────────────────
  function init() {
    setupNav();
    var yearEl = document.querySelector('[data-year]');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    var site = {};
    fetch('/api/site')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (s) { site = s || {}; applySite(site); })
      .catch(function () {})
      .then(function () { return fetch('/api/cars?destaque=1'); })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (cars) { renderCars(cars || [], site); })
      .catch(function () {
        var grid = document.querySelector('[data-cars]');
        if (grid) grid.innerHTML = '<div class="cars-empty">Não foi possível carregar o estoque agora.</div>';
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
