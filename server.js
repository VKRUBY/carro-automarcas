'use strict';

/**
 * CarRo Automarcas — servidor / backend
 * -------------------------------------
 * Node + Express, sem dependências nativas. Persiste os dados em arquivos
 * JSON dentro de ./data e guarda as imagens enviadas em ./public/assets/uploads.
 *
 * - Site público .............. /            (public/index.html)
 * - Painel administrativo ..... /admin       (public/admin.html)
 * - API REST .................. /api/*
 *
 * Variáveis de ambiente:
 *   PORT            porta HTTP (padrão 3000)
 *   ADMIN_PASSWORD  senha do painel admin (padrão "carro-admin")
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'carro-admin';

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'assets', 'uploads');
const CARS_FILE = path.join(DATA_DIR, 'cars.json');
const SITE_FILE = path.join(DATA_DIR, 'site.json');

// ── Infra de arquivos ───────────────────────────────────────────────────────
for (const dir of [DATA_DIR, UPLOADS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  // Escrita atômica: grava em arquivo temporário e renomeia.
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// ── Dados iniciais (seed) ────────────────────────────────────────────────────
const SEED_CARS = [
  { modelo: 'VW T-Cross', versao: 'Comfortline 1.0 TSI', tag: 'Seminovo', especificacoes: ['2021', 'Automático', 'Flex'], preco: 'R$ 118.900', imagem: '' },
  { modelo: 'Fiat Fastback', versao: 'Audace Turbo 200', tag: 'Seminovo', especificacoes: ['2023', 'Automático', 'Flex'], preco: 'R$ 124.900', imagem: '' },
  { modelo: 'BMW Série 5', versao: '530i M Sport', tag: 'Premium', especificacoes: ['2019', 'Automático', 'Gasolina'], preco: 'R$ 249.900', imagem: '' },
  { modelo: 'Mitsubishi Pajero', versao: 'Dakar 3.2 Diesel 4x4', tag: 'SUV', especificacoes: ['2016', 'Automático', 'Diesel'], preco: 'R$ 168.900', imagem: '' },
  { modelo: 'Ford Fiesta', versao: 'SE 1.6 Hatch', tag: 'Entrada', especificacoes: ['2014', 'Manual', 'Flex'], preco: 'R$ 42.900', imagem: '' },
  { modelo: 'VW Kombi', versao: 'Customizada · edição especial', tag: 'Clássico', especificacoes: ['1997', 'Manual', 'Restaurada'], preco: 'R$ 89.900', imagem: '' }
];

const DEFAULT_SITE = {
  nome: 'CarRo Automarcas',
  telefone: '(54) 3019-3300',
  whatsapp: '5554999999999',
  instagram: '@carroautomarcas',
  endereco: 'Rua Tronca, 3270 · Rio Branco',
  cidade: 'Caxias do Sul · RS',
  atendimento: 'Seg a sex 8h–18h30 · Sáb 9h–13h',
  mapaUrl: 'https://www.google.com/maps/search/?api=1&query=Rua+Tronca+3270+Caxias+do+Sul',
  precoVisivel: true, // mostrar preço nos cards; se false, exibe "Sob consulta"
  imagens: {
    hero: '',
    vender: '',
    fachada: ''
  }
};

function ensureSeed() {
  if (!fs.existsSync(CARS_FILE)) {
    const now = Date.now();
    const cars = SEED_CARS.map((c, i) => ({
      id: crypto.randomUUID(),
      ...c,
      destaque: true,
      criadoEm: now + i,
      atualizadoEm: now + i
    }));
    writeJson(CARS_FILE, cars);
  }
  if (!fs.existsSync(SITE_FILE)) {
    writeJson(SITE_FILE, DEFAULT_SITE);
  }
}
ensureSeed();

const getCars = () => readJson(CARS_FILE, []);
const saveCars = (cars) => writeJson(CARS_FILE, cars);
const getSite = () => ({ ...DEFAULT_SITE, ...readJson(SITE_FILE, {}), imagens: { ...DEFAULT_SITE.imagens, ...(readJson(SITE_FILE, {}).imagens || {}) } });
const saveSite = (site) => writeJson(SITE_FILE, site);

// ── Imagens: grava data URL como arquivo e devolve o caminho público ─────────
const MIME_EXT = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif'
};

function saveDataUrl(dataUrl, prefix) {
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl || '');
  if (!m) return null;
  const ext = MIME_EXT[m[1].toLowerCase()];
  if (!ext) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) throw new Error('Imagem muito grande (máx. 8MB após compressão).');
  const name = `${prefix}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
  return `/assets/uploads/${name}`;
}

function removeUpload(publicPath) {
  if (!publicPath || !publicPath.startsWith('/assets/uploads/')) return;
  const file = path.join(PUBLIC_DIR, publicPath.replace(/^\//, ''));
  // Confina a exclusão ao diretório de uploads.
  if (!path.resolve(file).startsWith(path.resolve(UPLOADS_DIR))) return;
  fs.promises.unlink(file).catch(() => {});
}

// Aceita string de imagem que pode ser: data URL (novo upload), caminho já
// existente (/assets/uploads/...), URL http(s) externa, ou vazio.
function resolveImage(input, prefix, previous) {
  if (input == null) return previous || '';
  const value = String(input).trim();
  if (value === '') return '';
  if (value.startsWith('data:')) return saveDataUrl(value, prefix) || (previous || '');
  return value; // caminho existente ou URL externa
}

// ── Autenticação simples por token em memória ────────────────────────────────
const tokens = new Set();

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token && tokens.has(token)) return next();
  res.status(401).json({ erro: 'Não autorizado. Faça login no painel.' });
}

// ── Middlewares ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '12mb' }));

// ── API: autenticação ────────────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { senha } = req.body || {};
  if (senha !== ADMIN_PASSWORD) {
    return res.status(401).json({ erro: 'Senha incorreta.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  tokens.add(token);
  res.json({ token });
});

app.post('/api/logout', requireAuth, (req, res) => {
  const token = (req.get('authorization') || '').slice(7);
  tokens.delete(token);
  res.json({ ok: true });
});

// Verifica se o token ainda é válido (usado pelo painel ao carregar).
app.get('/api/me', requireAuth, (req, res) => res.json({ ok: true }));

// ── API: configurações do site ───────────────────────────────────────────────
app.get('/api/site', (req, res) => res.json(getSite()));

app.put('/api/site', requireAuth, (req, res) => {
  try {
    const atual = getSite();
    const body = req.body || {};
    const camposTexto = ['nome', 'telefone', 'whatsapp', 'instagram', 'endereco', 'cidade', 'atendimento', 'mapaUrl'];
    const novo = { ...atual };
    for (const campo of camposTexto) {
      if (typeof body[campo] === 'string') novo[campo] = body[campo].trim();
    }
    if (typeof body.precoVisivel === 'boolean') novo.precoVisivel = body.precoVisivel;

    const imgs = { ...atual.imagens };
    const entrada = body.imagens || {};
    for (const slot of ['hero', 'vender', 'fachada']) {
      if (slot in entrada) {
        const anterior = imgs[slot];
        const resolvido = resolveImage(entrada[slot], `site-${slot}`, anterior);
        if (resolvido !== anterior) removeUpload(anterior);
        imgs[slot] = resolvido;
      }
    }
    novo.imagens = imgs;
    saveSite(novo);
    res.json(novo);
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

// ── API: catálogo de carros (CRUD) ───────────────────────────────────────────
function normalizarEspecs(input) {
  if (Array.isArray(input)) return input.map((x) => String(x).trim()).filter(Boolean).slice(0, 6);
  if (typeof input === 'string') return input.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6);
  return [];
}

function montarCarroFromBody(body, previous) {
  const p = previous || {};
  return {
    modelo: (body.modelo ?? p.modelo ?? '').toString().trim(),
    versao: (body.versao ?? p.versao ?? '').toString().trim(),
    tag: (body.tag ?? p.tag ?? '').toString().trim(),
    preco: (body.preco ?? p.preco ?? '').toString().trim(),
    especificacoes: 'especificacoes' in body ? normalizarEspecs(body.especificacoes) : (p.especificacoes || []),
    destaque: typeof body.destaque === 'boolean' ? body.destaque : (p.destaque ?? true)
  };
}

// Público: lista de carros. ?destaque=1 filtra só os destacados.
app.get('/api/cars', (req, res) => {
  let cars = getCars().sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
  if (req.query.destaque === '1') cars = cars.filter((c) => c.destaque);
  res.json(cars);
});

app.get('/api/cars/:id', (req, res) => {
  const car = getCars().find((c) => c.id === req.params.id);
  if (!car) return res.status(404).json({ erro: 'Carro não encontrado.' });
  res.json(car);
});

app.post('/api/cars', requireAuth, (req, res) => {
  try {
    const body = req.body || {};
    const base = montarCarroFromBody(body);
    if (!base.modelo) return res.status(400).json({ erro: 'Informe ao menos o modelo do carro.' });
    const now = Date.now();
    const car = {
      id: crypto.randomUUID(),
      ...base,
      imagem: resolveImage(body.imagem, 'carro', ''),
      criadoEm: now,
      atualizadoEm: now
    };
    const cars = getCars();
    cars.push(car);
    saveCars(cars);
    res.status(201).json(car);
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

app.put('/api/cars/:id', requireAuth, (req, res) => {
  try {
    const cars = getCars();
    const idx = cars.findIndex((c) => c.id === req.params.id);
    if (idx < 0) return res.status(404).json({ erro: 'Carro não encontrado.' });
    const prev = cars[idx];
    const body = req.body || {};
    const base = montarCarroFromBody(body, prev);
    if (!base.modelo) return res.status(400).json({ erro: 'Informe ao menos o modelo do carro.' });

    let imagem = prev.imagem;
    if ('imagem' in body) {
      const resolvido = resolveImage(body.imagem, 'carro', prev.imagem);
      if (resolvido !== prev.imagem) removeUpload(prev.imagem);
      imagem = resolvido;
    }
    cars[idx] = { ...prev, ...base, imagem, atualizadoEm: Date.now() };
    saveCars(cars);
    res.json(cars[idx]);
  } catch (e) {
    res.status(400).json({ erro: e.message });
  }
});

app.delete('/api/cars/:id', requireAuth, (req, res) => {
  const cars = getCars();
  const idx = cars.findIndex((c) => c.id === req.params.id);
  if (idx < 0) return res.status(404).json({ erro: 'Carro não encontrado.' });
  const [removido] = cars.splice(idx, 1);
  removeUpload(removido.imagem);
  saveCars(cars);
  res.json({ ok: true });
});

// ── Arquivos estáticos + rotas de página ─────────────────────────────────────
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (/[\\/]assets[\\/]/.test(filePath)) {
      // Imagens: revalida sempre via ETag (evita servir versão antiga de um asset trocado).
      res.setHeader('Cache-Control', 'no-cache');
    } else if (/\.(html|css|js)$/i.test(filePath)) {
      // HTML/CSS/JS: nunca guardar em cache — o navegador sempre pega a versão atual.
      res.setHeader('Cache-Control', 'no-store');
    }
  }
}));

const sendPage = (res, file) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC_DIR, file));
};
app.get('/login', (req, res) => sendPage(res, 'login.html'));
app.get('/admin', (req, res) => sendPage(res, 'admin.html'));
app.get('/', (req, res) => sendPage(res, 'index.html'));

// 404 da API em JSON (páginas caem no static acima).
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.listen(PORT, () => {
  console.log(`\n  CarRo Automarcas rodando`);
  console.log(`  ▸ Site:  http://localhost:${PORT}`);
  console.log(`  ▸ Admin: http://localhost:${PORT}/admin   (senha: ${ADMIN_PASSWORD})\n`);
});
