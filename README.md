# CarRo Automarcas — site + backend + catálogo com CRUD

Site institucional da **CarRo Automarcas** (Caxias do Sul/RS) reconstruído a
partir do design, agora com **backend em Node.js**, **layout responsivo** e um
**painel administrativo (CRUD)** para gerenciar o catálogo de veículos e as
imagens do site.

## Como rodar

Pré-requisito: **Node.js 18+** (testado no Node 22).

```bash
npm install
npm start
```

Depois abra:

- **Site:** http://localhost:3000
- **Painel admin:** http://localhost:3000/admin

> Durante o desenvolvimento, use `npm run dev` (reinicia sozinho ao salvar).

## Painel administrativo

Acesse `/admin` e entre com a senha. A senha padrão é **`carro-admin`**.

Para definir sua própria senha, use a variável de ambiente `ADMIN_PASSWORD`:

```bash
# Windows (PowerShell)
$env:ADMIN_PASSWORD="minhaSenhaForte"; npm start

# Linux/Mac
ADMIN_PASSWORD=minhaSenhaForte npm start
```

No painel você pode:

- **Catálogo** — adicionar, editar e excluir veículos (modelo, versão, selo,
  preço, especificações, foto e se aparece nos destaques da página inicial).
- **Site & imagens** — editar telefone, WhatsApp, Instagram, endereço, horário
  e as **imagens fixas** do site (hero, "venda seu carro" e fachada), além de
  ligar/desligar a exibição dos preços.

As fotos são redimensionadas no navegador (máx. 1400px, WebP) antes do envio,
para o site ficar leve.

## Imagens ("lugares pré-estabelecidos")

- O **logo** (`public/assets/logo-carro.png`) já está posicionado no cabeçalho,
  na seção "A loja" e no rodapé.
- Os demais espaços do design (hero, venda, fachada e a **foto de cada
  veículo**) são preenchidos pelo painel admin e aparecem automaticamente no
  site. Enquanto vazios, mostram um placeholder com a descrição do que entra ali.

## API REST

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | `/api/cars` | — | Lista veículos (`?destaque=1` só os destaques) |
| GET | `/api/cars/:id` | — | Um veículo |
| POST | `/api/cars` | ✔ | Cria veículo |
| PUT | `/api/cars/:id` | ✔ | Atualiza veículo |
| DELETE | `/api/cars/:id` | ✔ | Remove veículo (e sua foto) |
| GET | `/api/site` | — | Configurações do site |
| PUT | `/api/site` | ✔ | Atualiza configurações e imagens |
| POST | `/api/login` | — | `{ "senha": "..." }` → `{ token }` |

Rotas com ✔ exigem o cabeçalho `Authorization: Bearer <token>`.

## Estrutura

```
carRoAutomarcas/
├── server.js              # Servidor Express + API REST
├── package.json
├── data/                  # Persistência (JSON) — criado ao rodar
│   ├── cars.json          # Catálogo (semeado com 6 veículos)
│   └── site.json          # Configurações do site
└── public/
    ├── index.html         # Site público
    ├── admin.html         # Painel administrativo
    ├── css/               # styles.css (site) · admin.css (painel)
    ├── js/                # app.js (site) · admin.js (painel)
    └── assets/
        ├── logo-carro.png
        └── uploads/       # Fotos enviadas pelo painel
```

## Notas técnicas

- Sem banco de dados nem dependências nativas: os dados ficam em arquivos JSON e
  as fotos como arquivos em `public/assets/uploads/`. Simples de hospedar e
  fazer backup (basta copiar `data/` e `public/assets/uploads/`).
- Autenticação por token em memória (some ao reiniciar o servidor). Para produção
  séria, troque a senha padrão via `ADMIN_PASSWORD` e sirva atrás de HTTPS.
