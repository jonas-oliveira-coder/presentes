# Casa — Lista de Presentes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o monólito completo da lista de presentes do Jonas e da May (`server/` Express + TypeScript + Prisma + SQLite e `client/` Vite + React + TypeScript), com autenticação por perfil (`ADMIN` / `GUEST`), links de afiliado Shopee/Mercado Livre, gerador de Pix estático EMV BR Code + QR Code e fluxo de confirmação manual.

**Architecture:** Repositório único na branch `main` com `package.json` na raiz orquestrando `server/` e `client/`. Em desenvolvimento, `npm run dev` sobe a API na porta `3001` e o Vite na `5173` com proxy `/api`; em produção, o Express serve `/api/*` e os arquivos estáticos compilados de `client/dist`. Toda lógica de disponibilidade e geração de payload Pix roda no servidor em transações Prisma sobre SQLite.

**Tech Stack:** Node.js, TypeScript, Express, Zod, Prisma (SQLite), bcryptjs, jsonwebtoken, cookie-parser, Vitest, Supertest, Vite, React 18, React Router, qrcode.react, Lucide Icons.

**Spec:** [docs/superpowers/specs/2026-12-27-casa-gift-registry-design.md](file:///home/jonas/Documentos/Projetos/Sites/casa/docs/superpowers/specs/2026-12-27-casa-gift-registry-design.md)

## Global Constraints

- Monólito único em `/home/jonas/Documentos/Projetos/Sites/casa`, usando exclusivamente a branch `main` (sem `homolog`).
- Banco SQLite via Prisma para execução local sem dependências externas.
- Valores monetários sempre em centavos inteiros (`priceCents`, `amountCents` > 0).
- Links de afiliado (`productUrl`) da Shopee, Mercado Livre e outras lojas devem ser preservados integralmente sem remoção ou reescrita de query params.
- Contas `ADMIN` nunca podem ser criadas via registro público (`/api/auth/register` força `role: "GUEST"`); admins iniciais são criados via seed.
- Sessão via cookie `HttpOnly`, `SameSite=Lax` com JWT assinado.
- Verificação obrigatória antes de concluir: `npm test` e `npm run build` executados após a última edição.

## Review Focus

- **Concorrência na última unidade de presente**: dois convidados clicam em "Reservar" ou "Pix" quase ao mesmo tempo para um item com `quantity = 1` — o segundo deve receber `409 Conflict` e nunca duplicar reserva ativa.
- **Pix sem chave configurada pelo admin**: convidado tenta gerar Pix antes de Jonas/May salvarem `pixKey` em `/admin` — API deve retornar `400` claro ("Chave Pix ainda não configurada") em vez de gerar BR Code inválido.
- **Normalização de caracteres no BR Code Pix**: `merchantName` ou `merchantCity` com acentos/ç (ex: "São Paulo", "João & May") — gerador deve remover acentos, truncar nos limites EMV (25 e 15 chars) e calcular CRC16-CCITT válido.
- **Preservação de query params de afiliado**: URLs longas da Shopee/Mercado Livre com `?uls_trackid=...&utm_source=...` — cadastro e renderização devem manter a URL byte-a-byte idêntica.
- **Proteção contra escalação de privilégio e cancelamento indevido**: `GUEST` tentando acessar `/api/admin/*`, enviar `role: "ADMIN"` no registro ou cancelar contribuição de outro usuário — deve receber `403` / `404` e ter `role` ignorado no registro.

---

### Task 1: Inicialização do Monólito, Git (`main`), Prisma Schema & Seed

**Files:**
- Create: `.gitignore`
- Create: `.env.example`
- Create: `package.json`
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.ts`
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/vitest.config.ts`
- Create: `README.md`

**Interfaces:**
- Produces: modelos Prisma `User`, `Gift`, `GiftContribution`, `PixConfig` e script `seedDatabase(prisma)` em `prisma/seed.ts`.

- [ ] **Step 1: Inicializar Git na branch `main` e criar `.gitignore`, `.env.example` e `package.json` raiz**

```bash
git init -b main
```

Criar `.gitignore` (ignorando `node_modules`, `dist`, `.env`, `prisma/*.db`, `prisma/*.db-journal`), `.env.example` (`PORT=3001`, `DATABASE_URL="file:./dev.db"`, `JWT_SECRET="change-me-in-prod"`, `ADMIN_JONAS_EMAIL="jonas@casa.local"`, `ADMIN_JONAS_PASSWORD="changeme123"`, `ADMIN_MAY_EMAIL="may@casa.local"`, `ADMIN_MAY_PASSWORD="changeme123"`), e `package.json` raiz com workspaces/scripts `dev`, `build`, `start`, `test`, `db:push`, `db:seed`.

- [ ] **Step 2: Criar `server/package.json`, `server/tsconfig.json` e `server/vitest.config.ts`**

Configurar dependências do backend (`express`, `cors`, `cookie-parser`, `bcryptjs`, `jsonwebtoken`, `zod`, `@prisma/client`) e devDependencies (`typescript`, `tsx`, `vitest`, `supertest`, `prisma`, `@types/*`).

- [ ] **Step 3: Criar `prisma/schema.prisma` e `prisma/seed.ts`**

Definir modelos `User`, `Gift`, `GiftContribution`, `PixConfig` conforme a spec (com `onDelete: Cascade` / índices em `giftId` e `userId`). Em `prisma/seed.ts`, exportar `seedDatabase(prisma)` idempotente que cria/atualiza os 2 admins (Jonas e May) e garante `PixConfig` `id = 1`.

- [ ] **Step 4: Instalar dependências, gerar Prisma Client, aplicar schema e rodar seed**

Run: `npm install && npx prisma generate && npx prisma db push && npm run db:seed`
Expected: Prisma Client gerado, `prisma/dev.db` criado e seed concluído sem erros.

- [ ] **Step 5: Criar `README.md` inicial com o fluxo `main`-only e comandos locais**

Documentar estrutura do monólito, comandos (`npm run dev`, `npm test`, `npm run build`, `npm start`), fluxo Git apenas na `main` e verificação pré-conclusão.

- [ ] **Step 6: Commit**

```bash
git add .gitignore .env.example package.json prisma/ server/package.json server/tsconfig.json server/vitest.config.ts README.md
git commit -m "chore: initialize monolith workspace, prisma schema and seed"
```

---

### Task 2: Gerador de Pix Estático (EMV BR Code) + Testes Unitários

**Files:**
- Create: `server/src/lib/pix.ts`
- Test: `server/src/lib/__tests__/pix.test.ts`

**Interfaces:**
- Produces:
  - `export interface PixPayloadInput { pixKey: string; merchantName: string; merchantCity: string; amountCents: number; txid?: string; }`
  - `export function crc16Ccitt(payload: string): string`
  - `export function generateStaticPixPayload(input: PixPayloadInput): string`

- [ ] **Step 1: Escrever testes que falham para `generateStaticPixPayload` e `crc16Ccitt`**

Testar em `server/src/lib/__tests__/pix.test.ts`:
- Formatação exata de `amountCents = 14990` -> campo `54` contém `"149.90"`.
- Normalização de acentos e truncamento (`"São Paulo"` -> `"SAO PAULO"`, nome > 25 chars truncado em 25).
- Validação do checksum CRC16 nos últimos 4 caracteres (`6304XXXX` bate com `crc16Ccitt(payloadSemCrc)`).
- Erro se `pixKey` vazia ou `amountCents <= 0`.

- [ ] **Step 2: Rodar testes para confirmar falha**

Run: `npm --workspace=server test -- src/lib/__tests__/pix.test.ts`
Expected: FAIL (módulo `../pix` não encontrado).

- [ ] **Step 3: Implementar `crc16Ccitt` e `generateStaticPixPayload` em `server/src/lib/pix.ts`**

Implementar normalização ASCII (`NFD` + remoção de diacríticos + filtro alfanumérico/espaço), montagem TLV (`ID + length(2 digits) + value`) para campos `00`, `26`, `52`, `53`, `54`, `58`, `59`, `60`, `62` e `6304` + CRC16-CCITT (`0xFFFF`, polinômio `0x1021`).

- [ ] **Step 4: Rodar testes para confirmar aprovação**

Run: `npm --workspace=server test -- src/lib/__tests__/pix.test.ts`
Expected: PASS (todos os testes de `pix.test.ts` verdes).

- [ ] **Step 5: Commit**

```bash
git add server/src/lib/pix.ts server/src/lib/__tests__/pix.test.ts
git commit -m "feat(pix): add static EMV BR Code generator with CRC16 tests"
```

---

### Task 3: Autenticação, Middleware de Perfil e Prisma Singleton

**Files:**
- Create: `server/src/lib/prisma.ts`
- Create: `server/src/lib/auth.ts`
- Create: `server/src/routes/auth.ts`
- Create: `server/src/app.ts`
- Test: `server/src/routes/__tests__/auth.test.ts`

**Interfaces:**
- Produces:
  - `prisma` singleton em `server/src/lib/prisma.ts`
  - `hashPassword`, `verifyPassword`, `signAuthToken`, `requireAuth`, `requireAdmin`, `AUTH_COOKIE_NAME` em `server/src/lib/auth.ts`
  - `createApp()` em `server/src/app.ts`

- [ ] **Step 1: Escrever testes de integração para `/api/auth`**

Em `server/src/routes/__tests__/auth.test.ts` (usando banco SQLite de teste isolado ou helper de limpeza):
- `POST /api/auth/register` cria usuário com `role: "GUEST"` mesmo se body tentar enviar `role: "ADMIN"`, e define cookie `HttpOnly`.
- `POST /api/auth/login` retorna `200` com `{ user: { id, name, email, role } }` para credenciais válidas e `401` para senha inválida.
- `GET /api/auth/me` retorna `401` sem cookie e `200` com cookie válido.
- `POST /api/auth/logout` limpa cookie.

- [ ] **Step 2: Rodar testes para confirmar falha**

Run: `npm --workspace=server test -- src/routes/__tests__/auth.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar `prisma.ts`, `auth.ts`, `routes/auth.ts` e `app.ts` base**

Implementar `bcryptjs` (cost 10), JWT (`JWT_SECRET` com fallback dev apenas fora de `production`), cookie `HttpOnly` + `SameSite=Lax`, validação Zod nas rotas de auth e `GET /api/health`.

- [ ] **Step 4: Rodar testes para confirmar aprovação**

Run: `npm --workspace=server test -- src/routes/__tests__/auth.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/lib/prisma.ts server/src/lib/auth.ts server/src/routes/auth.ts server/src/app.ts server/src/routes/__tests__/auth.test.ts
git commit -m "feat(auth): add cookie JWT auth, role guards and auth routes"
```

---

### Task 4: CRUD de Presentes & Preservação de Links de Afiliado

**Files:**
- Create: `server/src/routes/gifts.ts`
- Modify: `server/src/app.ts` (registrar `/api/gifts`)
- Test: `server/src/routes/__tests__/gifts.test.ts`

**Interfaces:**
- Consumes: `requireAuth`, `requireAdmin` de `server/src/lib/auth.ts`
- Produces: rotas `GET /api/gifts`, `GET /api/gifts/:id`, `POST /api/gifts`, `PATCH /api/gifts/:id`, `DELETE /api/gifts/:id` retornando `availableQuantity` calculado.

- [ ] **Step 1: Escrever testes de integração para `/api/gifts`**

Testar em `server/src/routes/__tests__/gifts.test.ts`:
- `GET /api/gifts` é público e retorna apenas presentes ativos com `availableQuantity`.
- `POST /api/gifts` rejeita `GUEST` (`403`) e aceita `ADMIN` (`201`), preservando exatamente URL longa da Shopee/ML com query params de afiliado.
- `PATCH /api/gifts/:id` atualiza preço/título/ativo como `ADMIN`.
- `DELETE /api/gifts/:id` remove presente sem contribuições ativas; se houver contribuição ativa, arquiva (`isActive = false`) mantendo histórico.

- [ ] **Step 2: Rodar testes para confirmar falha**

Run: `npm --workspace=server test -- src/routes/__tests__/gifts.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar `server/src/routes/gifts.ts` e registrar em `app.ts`**

Validar URL com `z.string().url()` (aceitando `http://` ou `https://` sem modificar query string), calcular `availableQuantity = Math.max(0, gift.quantity - activeContributionsCount)` e suportar filtros `category`, `store`, `onlyAvailable`, `q`.

- [ ] **Step 4: Rodar testes para confirmar aprovação**

Run: `npm --workspace=server test -- src/routes/__tests__/gifts.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/gifts.ts server/src/app.ts server/src/routes/__tests__/gifts.test.ts
git commit -m "feat(gifts): add public gift catalog and admin CRUD preserving affiliate URLs"
```

---

### Task 5: Contribuições, Reservas, Pix Estático & Painel Admin API

**Files:**
- Create: `server/src/routes/contributions.ts`
- Create: `server/src/routes/admin.ts`
- Create: `server/src/index.ts`
- Modify: `server/src/app.ts` (registrar rotas + static `client/dist` em produção)
- Test: `server/src/routes/__tests__/contributions.test.ts`

**Interfaces:**
- Consumes: `generateStaticPixPayload` de `server/src/lib/pix.ts`, `requireAuth`, `requireAdmin` de `server/src/lib/auth.ts`
- Produces:
  - `/api/contributions/me`, `POST /api/contributions`, `POST /api/contributions/:id/cancel`
  - `/api/admin/contributions`, `POST /api/admin/contributions/:id/confirm`, `GET/PUT /api/admin/pix-config`

- [ ] **Step 1: Escrever testes de integração para contribuições e admin Pix**

Testar em `server/src/routes/__tests__/contributions.test.ts`:
- Convidado logado cria `PURCHASE_LINK` -> status `RESERVED`, `availableQuantity` cai de 1 para 0.
- Segundo convidado tenta reservar o mesmo item (`quantity = 1`) -> recebe `409 Conflict`.
- Convidado tenta criar `PIX` sem `pixKey` configurada -> recebe `400`.
- Admin configura `pixKey` via `PUT /api/admin/pix-config`; convidado cria `PIX` -> recebe `201` com `pixPayload` válido contendo o valor do presente e status `PENDING_PIX`.
- Outro convidado tentando cancelar a contribuição recebe `403`; o dono cancelando muda para `CANCELLED` e libera a unidade.
- Admin confirma via `POST /api/admin/contributions/:id/confirm` -> status `CONFIRMED` com `confirmedAt`.

- [ ] **Step 2: Rodar testes para confirmar falha**

Run: `npm --workspace=server test -- src/routes/__tests__/contributions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar `contributions.ts`, `admin.ts`, `index.ts` e fallback SPA em `app.ts`**

Usar `prisma.$transaction` na criação de contribuições para checar disponibilidade atomicamente. Em `app.ts`, quando `NODE_ENV === "production"`, servir `client/dist` com fallback para `index.html` em rotas não-`/api`.

- [ ] **Step 4: Rodar toda a suíte do backend**

Run: `npm --workspace=server test`
Expected: PASS (todos os testes de `pix`, `auth`, `gifts` e `contributions` verdes).

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/contributions.ts server/src/routes/admin.ts server/src/index.ts server/src/app.ts server/src/routes/__tests__/contributions.test.ts
git commit -m "feat(contributions): add atomic reservations, static Pix flow and admin confirmation API"
```

---

### Task 6: Setup do Frontend (`client/` Vite + React + TypeScript + Design System)

**Files:**
- Create: `client/package.json`
- Create: `client/tsconfig.json`
- Create: `client/vite.config.ts`
- Create: `client/index.html`
- Create: `client/src/styles/tokens.css`
- Create: `client/src/styles/global.css`
- Create: `client/src/api/client.ts`
- Create: `client/src/context/AuthContext.tsx`

**Interfaces:**
- Produces: cliente HTTP tipado em `client/src/api/client.ts` (`api.auth`, `api.gifts`, `api.contributions`, `api.admin`), `AuthProvider` e `useAuth()` em `client/src/context/AuthContext.tsx`.

- [ ] **Step 1: Criar `client/package.json`, `client/tsconfig.json` e `client/vite.config.ts`**

Configurar React 18, `react-router-dom`, `qrcode.react`, `lucide-react`, `vitest` + `@testing-library/react` e proxy `/api` -> `http://localhost:3001` no Vite.

- [ ] **Step 2: Criar `client/index.html` e tokens visuais (`tokens.css`, `global.css`)**

Definir paleta acolhedora de casa nova (fundo off-white quente `#FAF8F5`, superfície `#FFFFFF`, texto `#1E1B18`, acento terracota/oliva, badges de loja Shopee/Mercado Livre), tipografia legível, foco visível acessível (`:focus-visible`) e transições suaves respeitando `prefers-reduced-motion`.

- [ ] **Step 3: Implementar `client/src/api/client.ts` e `client/src/context/AuthContext.tsx`**

Todos os requests com `credentials: 'include'`, tratamento de erro estruturado (`ApiError`) e carregamento inicial de `/api/auth/me`.

- [ ] **Step 4: Instalar dependências e validar TypeScript + build do client**

Run: `npm install && npm --workspace=client run build`
Expected: build do Vite concluído sem erros de TypeScript.

- [ ] **Step 5: Commit**

```bash
git add client/package.json client/tsconfig.json client/vite.config.ts client/index.html client/src/
git commit -m "feat(client): scaffold Vite React app, design tokens, API client and AuthContext"
```

---

### Task 7: Catálogo Público, Login/Registro por Perfil e Modal de Presente/Pix

**Files:**
- Create: `client/src/components/Navbar.tsx`
- Create: `client/src/components/GiftCard.tsx`
- Create: `client/src/components/GiftActionModal.tsx`
- Create: `client/src/pages/HomePage.tsx`
- Create: `client/src/pages/LoginPage.tsx`
- Create: `client/src/pages/RegisterPage.tsx`
- Create: `client/src/App.tsx`
- Create: `client/src/main.tsx`

**Interfaces:**
- Consumes: `useAuth()` e `api` de Task 6.
- Produces: fluxo completo de navegação pública, login único que redireciona `ADMIN` -> `/admin` e `GUEST` -> `/me`, e modal com as duas opções: "Comprar pelo link (Shopee/ML)" e "Presentear via Pix" (QR Code + Copia e Cola).

- [ ] **Step 1: Implementar `Navbar.tsx`, `LoginPage.tsx` e `RegisterPage.tsx`**

Login único redireciona automaticamente conforme `user.role` (`ADMIN` -> `/admin`, `GUEST` -> `/me` ou `from` state).

- [ ] **Step 2: Implementar `GiftCard.tsx`, `GiftActionModal.tsx` e `HomePage.tsx`**

`HomePage` exibe hero do casal, filtros por categoria/loja/disponibilidade e grid responsivo de `GiftCard`. Ao clicar em presentear:
- Se não logado, direciona para `/login` preservando retorno.
- Se logado, abre `GiftActionModal` com:
  1. Aba **Comprar na Loja**: botão externo `target="_blank" rel="noopener noreferrer"` para `gift.productUrl` (intacto!) + botão "Já comprei / Reservar item" (chama `POST /api/contributions` com `type: "PURCHASE_LINK"`).
  2. Aba **Pix no Valor Exato**: campo opcional de recado + botão "Gerar QR Code Pix" -> exibe `QRCodeSVG` do `pixPayload` + botão "Copiar código Pix" com feedback visual.

- [ ] **Step 3: Configurar `App.tsx` e `main.tsx` com rotas protegidas por perfil**

Rotas `/`, `/login`, `/register`, `/me` (requer auth) e `/admin` (requer `ADMIN`).

- [ ] **Step 4: Validar typecheck e build do client**

Run: `npm --workspace=client exec tsc -- --noEmit && npm --workspace=client run build`
Expected: PASS sem erros.

- [ ] **Step 5: Commit**

```bash
git add client/src/
git commit -m "feat(client): add public gift catalog, role-based login and Pix/affiliate gift modal"
```

---

### Task 8: Painel do Convidado (`/me`), Painel Administrativo (`/admin`) e Verificação Final

**Files:**
- Create: `client/src/pages/GuestPanelPage.tsx`
- Create: `client/src/pages/AdminPanelPage.tsx`
- Modify: `client/src/App.tsx` (conectar `/me` e `/admin`)
- Test: `client/src/components/__tests__/GiftCard.test.tsx`

**Interfaces:**
- Consumes: `api.contributions`, `api.gifts`, `api.admin` de `client/src/api/client.ts`.
- Produces:
  - `GuestPanelPage`: lista reservas/Pix do convidado com status (`Reservado`, `Pix aguardando confirmação`, `Confirmado`, `Cancelado`), botão para reabrir QR Code Pix pendente e botão para cancelar reserva.
  - `AdminPanelPage`: abas **Presentes** (criar/editar/ativar/desativar/excluir com loja Shopee/ML/Outro e link de afiliado), **Pix & Confirmações** (listar `PENDING_PIX` e confirmar/cancelar com 1 clique) e **Configurar Chave Pix** (`pixKey`, `merchantName`, `merchantCity`, `txidPrefix`).

- [ ] **Step 1: Implementar `GuestPanelPage.tsx` e `AdminPanelPage.tsx`**

Garantir feedback claro de loading/erro/sucesso, formatação de centavos para `R$ XX,XX` e acessibilidade nos formulários e tabelas/cards.

- [ ] **Step 2: Escrever teste de componente em `client/src/components/__tests__/GiftCard.test.tsx`**

Verificar renderização de título, preço formatado (`R$ 149,90`), badge da loja (`Shopee` / `Mercado Livre`) e estado indisponível quando `availableQuantity === 0`.

- [ ] **Step 3: Conectar `/me` e `/admin` em `App.tsx`**

- [ ] **Step 4: Rodar verificação completa (testes + typecheck + build + smoke test de produção)**

Run: `npm test && npm run build`
Expected: Todos os testes do `server` e `client` passam, e `npm run build` compila `client/dist` e `server/dist` sem erros.

- [ ] **Step 5: Revisar `git status` e commitar**

Run: `git status`
```bash
git add client/src/
git commit -m "feat(panels): add guest panel, admin panel and frontend tests"
```
