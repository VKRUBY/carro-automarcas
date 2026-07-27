/* CarRo Automarcas — painel administrativo (CRUD) */
(function () {
  'use strict';

  var TOKEN_KEY = 'carro_admin_token';
  var token = sessionStorage.getItem(TOKEN_KEY) || '';
  var MAX_DIM = 1400; // maior lado da imagem enviada

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ── HTTP com token ─────────────────────────────────────────────────────────
  function api(method, url, body) {
    var opts = { method: method, headers: {} };
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return fetch(url, opts).then(function (r) {
      if (r.status === 401) { logout(); throw new Error('Sessão expirada. Faça login novamente.'); }
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.erro || ('Erro ' + r.status));
        return data;
      });
    });
  }

  // ── Redimensiona imagem no navegador → data URL WebP ───────────────────────
  function fileToDataUrl(file) {
    return createImageBitmap(file).then(function (bmp) {
      var scale = Math.min(1, MAX_DIM / Math.max(bmp.width, bmp.height));
      var w = Math.max(1, Math.round(bmp.width * scale));
      var h = Math.max(1, Math.round(bmp.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
      if (bmp.close) bmp.close();
      var out = canvas.toDataURL('image/webp', 0.85);
      if (out.indexOf('data:image/webp') !== 0) out = canvas.toDataURL('image/jpeg', 0.85);
      return out;
    });
  }

  // ── Editor de slot de imagem (reutilizável) ────────────────────────────────
  // Estado: '' (sem alteração/valor atual), 'REMOVE' (limpar) ou data URL nova.
  function setupSlot(el) {
    var preview = $('[data-preview]', el);
    var fileInput = $('[data-file]', el);
    var pending = null; // null = sem mudança
    var current = '';   // valor atual salvo

    function paint(url) {
      if (url) { preview.style.backgroundImage = 'url("' + url + '")'; preview.classList.add('has-image'); }
      else { preview.style.backgroundImage = ''; preview.classList.remove('has-image'); }
      preview.setAttribute('data-empty-label', url ? '' : 'sem imagem');
    }

    $('[data-pick]', el).addEventListener('click', function () { fileInput.click(); });
    $('[data-clear]', el).addEventListener('click', function () { pending = ''; current = ''; paint(''); });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      fileToDataUrl(f).then(function (url) { pending = url; paint(url); })
        .catch(function () { flash('Não foi possível ler a imagem.', true); });
    });

    return {
      load: function (url) { current = url || ''; pending = null; paint(current); },
      // Retorna o valor a enviar à API: undefined = não mexer; '' = remover; data URL = novo.
      value: function () { return pending === null ? undefined : pending; }
    };
  }

  // ── Mensagens ──────────────────────────────────────────────────────────────
  var flashEl = $('#flash');
  var flashTimer;
  function flash(msg, isError) {
    flashEl.textContent = msg;
    flashEl.classList.toggle('is-error', !!isError);
    flashEl.hidden = false;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { flashEl.hidden = true; }, 4000);
  }

  // ── Sessão ───────────────────────────────────────────────────────────────────
  // O login agora fica em /login (página separada). Sem sessão válida, vai para lá.
  function goLogin() { window.location.replace('/login'); }
  function showApp() { $('#app').hidden = false; loadCars(); loadSite(); }

  function logout() {
    if (token) api('POST', '/api/logout').catch(function () {});
    token = ''; sessionStorage.removeItem(TOKEN_KEY);
    goLogin();
  }

  $('#logout').addEventListener('click', logout);

  // ── Abas ────────────────────────────────────────────────────────────────────
  $$('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      $$('.tab').forEach(function (t) { t.classList.remove('is-active'); });
      tab.classList.add('is-active');
      var name = tab.getAttribute('data-tab');
      $('#tab-cars').hidden = name !== 'cars';
      $('#tab-site').hidden = name !== 'site';
    });
  });

  // ── Catálogo ─────────────────────────────────────────────────────────────────
  var cars = [];
  function loadCars() {
    api('GET', '/api/cars').then(function (list) {
      cars = list || [];
      renderCars();
    }).catch(function (e) { flash(e.message, true); });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderCars() {
    $('#cars-count').textContent = cars.length + (cars.length === 1 ? ' veículo' : ' veículos') + ' no catálogo';
    var list = $('#cars-list');
    if (!cars.length) {
      list.innerHTML = '<div class="cards-empty">Nenhum veículo ainda. Clique em “+ Novo veículo”.</div>';
      return;
    }
    list.innerHTML = cars.map(function (c) {
      var overlays =
        (c.tag ? '<span class="card__tag">' + esc(c.tag) + '</span>' : '') +
        (c.destaque ? '' : '<span class="card__hidden">Oculto</span>');
      var media = c.imagem
        ? '<div class="card__media" data-empty="false" style="background-image:url(\'' + encodeURI(c.imagem) + '\')">' + overlays + '</div>'
        : '<div class="card__media" data-empty="true">' + overlays + 'Sem foto</div>';
      return '<div class="card" data-id="' + c.id + '">' +
        media +
        '<div class="card__body">' +
          '<span class="card__name">' + esc(c.modelo) + '</span>' +
          (c.versao ? '<span class="card__version">' + esc(c.versao) + '</span>' : '') +
          (c.preco ? '<span class="card__price">' + esc(c.preco) + '</span>' : '') +
        '</div>' +
        '<div class="card__foot"><button class="btn btn--ghost btn--sm" data-edit="' + c.id + '">Editar</button></div>' +
      '</div>';
    }).join('');
    $$('[data-edit]', list).forEach(function (b) {
      b.addEventListener('click', function () { openCar(b.getAttribute('data-edit')); });
    });
  }

  // ── Modal de veículo ─────────────────────────────────────────────────────────
  var modal = $('#car-modal');
  var carForm = $('#car-form');
  var carSlot = setupSlot($('[data-slot="carro"]', modal));
  var editingId = null;

  function openCar(id) {
    editingId = id || null;
    var car = id ? cars.filter(function (c) { return c.id === id; })[0] : null;
    $('#car-modal-title').textContent = car ? 'Editar veículo' : 'Novo veículo';
    $('#car-error').hidden = true;
    carForm.modelo.value = car ? car.modelo || '' : '';
    carForm.versao.value = car ? car.versao || '' : '';
    carForm.tag.value = car ? car.tag || '' : '';
    carForm.preco.value = car ? car.preco || '' : '';
    carForm.especificacoes.value = car ? (car.especificacoes || []).join(', ') : '';
    carForm.destaque.checked = car ? car.destaque !== false : true;
    carSlot.load(car ? car.imagem : '');
    $('#delete-car').hidden = !car;
    modal.hidden = false;
    setTimeout(function () { carForm.modelo.focus(); }, 30);
  }
  function closeCar() { modal.hidden = true; editingId = null; }

  $$('[data-close]', modal).forEach(function (el) { el.addEventListener('click', closeCar); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeCar(); });
  $('#new-car').addEventListener('click', function () { openCar(null); });

  carForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var errEl = $('#car-error'); errEl.hidden = true;
    var payload = {
      modelo: carForm.modelo.value.trim(),
      versao: carForm.versao.value.trim(),
      tag: carForm.tag.value.trim(),
      preco: carForm.preco.value.trim(),
      especificacoes: carForm.especificacoes.value,
      destaque: carForm.destaque.checked
    };
    if (!payload.modelo) { errEl.textContent = 'Informe ao menos o modelo.'; errEl.hidden = false; return; }
    var img = carSlot.value();
    if (img !== undefined) payload.imagem = img;

    var saveBtn = $('#save-car'); saveBtn.disabled = true; saveBtn.textContent = 'Salvando…';
    var req = editingId ? api('PUT', '/api/cars/' + editingId, payload) : api('POST', '/api/cars', payload);
    req.then(function () {
      closeCar(); loadCars();
      flash(editingId ? 'Veículo atualizado.' : 'Veículo adicionado.');
    }).catch(function (err) { errEl.textContent = err.message; errEl.hidden = false; })
      .then(function () { saveBtn.disabled = false; saveBtn.textContent = 'Salvar'; });
  });

  $('#delete-car').addEventListener('click', function () {
    if (!editingId) return;
    if (!window.confirm('Excluir este veículo? Esta ação não pode ser desfeita.')) return;
    api('DELETE', '/api/cars/' + editingId).then(function () {
      closeCar(); loadCars(); flash('Veículo excluído.');
    }).catch(function (err) { flash(err.message, true); });
  });

  // ── Site & imagens ───────────────────────────────────────────────────────────
  var siteForm = $('#site-form');
  var siteSlots = {
    hero: setupSlot($('[data-slot="hero"]', siteForm)),
    vender: setupSlot($('[data-slot="vender"]', siteForm)),
    fachada: setupSlot($('[data-slot="fachada"]', siteForm))
  };

  function loadSite() {
    api('GET', '/api/site').then(function (site) {
      ['nome', 'telefone', 'whatsapp', 'instagram', 'endereco', 'cidade', 'atendimento', 'mapaUrl'].forEach(function (k) {
        if (siteForm[k]) siteForm[k].value = site[k] || '';
      });
      siteForm.precoVisivel.checked = site.precoVisivel !== false;
      var imgs = site.imagens || {};
      siteSlots.hero.load(imgs.hero);
      siteSlots.vender.load(imgs.vender);
      siteSlots.fachada.load(imgs.fachada);
    }).catch(function (e) { flash(e.message, true); });
  }

  siteForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var payload = {
      nome: siteForm.nome.value.trim(),
      telefone: siteForm.telefone.value.trim(),
      whatsapp: siteForm.whatsapp.value.trim(),
      instagram: siteForm.instagram.value.trim(),
      endereco: siteForm.endereco.value.trim(),
      cidade: siteForm.cidade.value.trim(),
      atendimento: siteForm.atendimento.value.trim(),
      mapaUrl: siteForm.mapaUrl.value.trim(),
      precoVisivel: siteForm.precoVisivel.checked,
      imagens: {}
    };
    ['hero', 'vender', 'fachada'].forEach(function (slot) {
      var v = siteSlots[slot].value();
      if (v !== undefined) payload.imagens[slot] = v;
    });

    var btn = siteForm.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Salvando…';
    api('PUT', '/api/site', payload).then(function () { loadSite(); flash('Alterações salvas.'); })
      .catch(function (err) { flash(err.message, true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Salvar alterações'; });
  });

  // ── Início ───────────────────────────────────────────────────────────────────
  if (token) {
    api('GET', '/api/me').then(showApp).catch(goLogin);
  } else {
    goLogin();
  }
})();
