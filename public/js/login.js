/* CarRo Automarcas — página de login (separada do painel) */
(function () {
  'use strict';

  var TOKEN_KEY = 'carro_admin_token';
  var $ = function (s) { return document.querySelector(s); };

  function goAdmin() { window.location.replace('/admin'); }

  // Já autenticado? Vai direto para o painel.
  var token = sessionStorage.getItem(TOKEN_KEY) || '';
  if (token) {
    fetch('/api/me', { headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) { if (r.ok) goAdmin(); })
      .catch(function () {});
  }

  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var errEl = $('#login-error'); errEl.hidden = true;
    var btn = this.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Entrando…';
    fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: $('#login-pass').value })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          errEl.textContent = res.d.erro || 'Falha no login.';
          errEl.hidden = false;
          btn.disabled = false; btn.textContent = 'Entrar';
          return;
        }
        sessionStorage.setItem(TOKEN_KEY, res.d.token);
        goAdmin();
      })
      .catch(function () {
        errEl.textContent = 'Erro de conexão.';
        errEl.hidden = false;
        btn.disabled = false; btn.textContent = 'Entrar';
      });
  });
})();
