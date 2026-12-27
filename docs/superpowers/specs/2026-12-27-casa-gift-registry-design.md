# Casa — Lista de Presentes (Design Document)

**Date:** 2026-12-27  
**Status:** Draft (pending builder check & user approval)  
**Workspace:** `/home/jonas/Documentos/Projetos/Sites/casa`

---

## 1. Intent & Why

Construir um site de **lista de presentes** para a casa do Jonas e da May em formato **monólito** (frontend e API no mesmo repositório), rodando localmente com configuração simples e pronto para subir em um servidor pequeno (`VPS`/instância única).

Os presentes vêm principalmente da **Shopee** e do **Mercado Livre** usando **links de afiliado** do casal, mas convidados também podem optar por **presentear via Pix** diretamente no valor do item, usando **chave/QR Code estático** gerado com o valor exato do presente.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Monólito único**: Frontend (`Vite + React + TypeScript`) e Backend (`Node.js + Express + TypeScript + Prisma`) no mesmo repositório, com comandos unificados na raiz (`npm run dev`, `npm test`, `npm run build`, `npm start`).
- **Banco local sem fricção**: `SQLite` via Prisma para rodar localmente sem depender de Docker ou serviços externos (mantendo schema compatível com migração futura para PostgreSQL).
- **Login único com roteamento por perfil**:
  - `ADMIN` (Jonas e May): acessa o Painel Administrativo (`/admin`).
  - `GUEST` (convidados): acessa o Painel do Convidado (`/me`).
- **Catálogo público + ações autenticadas**: qualquer visitante pode navegar pela lista de presentes; para reservar um item, registrar compra pelo link de afiliado ou gerar/confirmar intenção de Pix, o convidado faz login (ou cria conta rápida).
- **Preservação integral de links de afiliado**: URLs da Shopee, Mercado Livre ou outras lojas são armazenadas e abertas exatamente como cadastradas (sem remover parâmetros de rastreio/afiliado).
- **Pix estático com valor exato (EMV BR Code)**: geração de payload "Pix Copia e Cola" e QR Code contendo a chave Pix configurada pelo casal e o valor exato do item, com fluxo de confirmação manual no painel admin (`PENDING_PIX` → `CONFIRMED` ou `CANCELLED`).
- **Setup de fluxo e qualidade**: `README.md` documentando o fluxo do projeto (branch única `main`, testes com Vitest, build e verificação antes de concluir).

### Non-Goals
- Integração com gateway de pagamento ou webhooks automáticos de Pix (Mercado Pago, Asaas, Efí).
- Scraping automático de páginas da Shopee/Mercado Livre (sujeito a bloqueios/CAPTCHA); o cadastro de título, preço, imagem e link de afiliado é feito pelo admin.
- Suporte a múltiplas listas de presentes (multi-tenant); o sistema atende exclusivamente à lista do Jonas e da May.
- Uso de branch `homolog` (definido pelo usuário: apenas `main`).

### Anti-Goals
- Alterar, encurtar destrutivamente ou limpar query params de links de afiliado.
- Exigir configuração complexa de infraestrutura para rodar o ambiente local.
- Permitir que dois convidados reservem simultaneamente a última unidade disponível de um presente (deve haver checagem transacional no backend).
- Permitir que um usuário `GUEST` acesse rotas administrativas ou se autopromova a `ADMIN`.

---

## 3. Constraints

- **Repositório**: monólito em `/home/jonas/Documentos/Projetos/Sites/casa`, utilizando apenas a branch `main`.
- **Produção em instância única**: o servidor Node/Express serve a API em `/api/*` e os arquivos estáticos compilados do frontend (`client/dist`) na mesma porta.
- **Autenticação**: email + senha com hash seguro (`bcryptjs` ou `scrypt`) e sessão via cookie `HttpOnly` (`SameSite=Lax`) com JWT assinado. Contas `ADMIN` iniciais são criadas via script de seed/variáveis de ambiente (`ADMIN_EMAILS` ou seed explícito), nunca via registro público.
- **Moeda**: valores armazenados em **centavos inteiros** (`priceCents`, `amountCents`) para evitar erros de ponto flutuante e garantir formatação exata no BR Code Pix.

---

## 4. Approaches Considered

### Abordagem 1: Monólito Node/Express + Prisma + Vite/React *(Escolhida)*
- **Estrutura**: `server/` (Express + TS + Prisma + SQLite) e `client/` (Vite + React + TS) coordenados pelo `package.json` raiz.
- **Trade-offs**:
  - *Prós*: Alinhada 100% com a stack e skills do setup (React, Vite, TypeScript, Prisma, Vitest); deploy simples em processo único no servidor; zero infra externa local.
  - *Contras*: Exige dois sub-builds (`client` e `server`) orquestrados na raiz.

### Abordagem 2: Framework Fullstack único (Next.js + Prisma)
- **Trade-offs**: Build único, mas foge da stack Vite + React e consome mais memória em servidor pequeno. Descartada.

### Abordagem 3: Monólito SSR tradicional (Express + HTML templates + HTMX)
- **Trade-offs**: Muito leve, mas não aproveita o ecossistema React e as skills de UI/animações desejadas. Descartada.

---

## 5. Architecture & Data Model

### Estrutura de Pastas
```text
casa/
├── package.json              # Scripts raiz (dev, build, start, test, db:*)
├── prisma/
│   ├── schema.prisma         # Modelos SQLite
│   └── seed.ts               # Seed idempotente (admins Jonas & May + PixConfig inicial)
├── server/
│   ├── package.json
│   └── src/
│       ├── app.ts            # Express app (rotas /api + static client/dist em prod)
│       ├── index.ts          # Bootstrap do servidor HTTP
│       ├── lib/
│       │   ├── auth.ts       # Hash de senha, JWT, middleware requireAuth/requireAdmin
│       │   ├── pix.ts        # Gerador de EMV BR Code (CRC16-CCITT)
│       │   └── prisma.ts     # Singleton PrismaClient
│       └── routes/
│           ├── auth.ts       # /api/auth (register, login, logout, me)
│           ├── gifts.ts      # /api/gifts (listagem pública + CRUD admin)
│           ├── contributions.ts # /api/contributions (reservar, registrar Pix, confirmar/cancelar)
│           └── admin.ts      # /api/admin/pix-config, métricas/pendências
├── client/
│   ├── package.json
│   ├── index.html
│   └── src/
│       ├── api/              # Cliente HTTP tipado (fetch com credentials: 'include')
│       ├── components/       # UI reutilizável (GiftCard, PixModal, StatusBadge, etc.)
│       ├── context/          # AuthContext (usuário logado + role)
│       └── pages/            # HomeCatalog, Login, Register, GuestPanel, AdminPanel
├── docs/
│   └── superpowers/
└── README.md                 # Guia do projeto e fluxo de trabalho
```

### Modelo de Dados (Prisma)
- **`User`**:
  - `id` (String, CUID/UUID)
  - `name` (String)
  - `email` (String, unique)
  - `passwordHash` (String)
  - `role` (`"ADMIN" | "GUEST"`, default `"GUEST"`)
  - `createdAt` (DateTime)
- **`Gift`**:
  - `id` (String)
  - `title` (String)
  - `description` (String, opcional)
  - `priceCents` (Int, > 0)
  - `imageUrl` (String, opcional)
  - `productUrl` (String — link de afiliado completo)
  - `store` (`"SHOPEE" | "MERCADO_LIVRE" | "OTHER"`)
  - `category` (String, ex: `"Cozinha"`, `"Quarto"`, `"Sala"`)
  - `quantity` (Int, default `1`, >= 1)
  - `isActive` (Boolean, default `true`)
  - `createdAt`, `updatedAt` (DateTime)
- **`GiftContribution`**:
  - `id` (String)
  - `giftId` (String, FK → `Gift`)
  - `userId` (String, FK → `User`)
  - `type` (`"PURCHASE_LINK" | "PIX"`)
  - `status` (`"RESERVED" | "PENDING_PIX" | "CONFIRMED" | "CANCELLED"`)
  - `amountCents` (Int)
  - `message` (String, opcional — recado do convidado para o casal)
  - `pixPayload` (String, opcional — snapshot do BR Code gerado)
  - `createdAt` (DateTime)
  - `confirmedAt` (DateTime, opcional)
- **`PixConfig`**:
  - `id` (Int, default `1`, singleton)
  - `pixKey` (String — chave Pix do casal)
  - `merchantName` (String — até 25 chars ASCII no BR Code)
  - `merchantCity` (String — até 15 chars ASCII no BR Code)
  - `txidPrefix` (String, default `"CASA"`)
  - `updatedAt` (DateTime)

> **Regra de disponibilidade de um presente**:  
> Unidades ocupadas = contagem de `GiftContribution` daquele `giftId` com `status` em `["RESERVED", "PENDING_PIX", "CONFIRMED"]`.  
> Unidades disponíveis = `gift.quantity - ocupadas`.  
> Criação de contribuição (`PURCHASE_LINK` ou `PIX`) ocorre dentro de `prisma.$transaction(...)` garantindo que `ocupadas < gift.quantity`.

---

## 6. API Surface & Flows

### Autenticação (`/api/auth`)
- `POST /api/auth/register`: cria conta `GUEST`, define cookie `HttpOnly`, retorna usuário `{ id, name, email, role }`.
- `POST /api/auth/login`: valida credenciais, define cookie `HttpOnly`, retorna usuário (frontend redireciona `ADMIN` → `/admin` e `GUEST` → `/me` ou origem).
- `POST /api/auth/logout`: limpa cookie.
- `GET /api/auth/me`: retorna usuário atual ou `401`.

### Presentes (`/api/gifts`)
- `GET /api/gifts`: público; retorna presentes ativos com `availableQuantity`, filtros opcionais (`category`, `store`, `onlyAvailable`, `q`).
- `POST /api/gifts`: `ADMIN`; cria presente validando URL e preço em centavos.
- `PATCH /api/gifts/:id`: `ADMIN`; edita dados ou ativa/desativa presente.
- `DELETE /api/gifts/:id`: `ADMIN`; remove presente sem contribuições ativas (ou arquiva com `isActive = false` se já houver histórico).

### Contribuições & Pix (`/api/contributions`)
- `GET /api/contributions/me`: `GUEST` ou `ADMIN`; lista contribuições do usuário logado com dados do presente.
- `POST /api/contributions`: autenticado; recebe `{ giftId, type: "PURCHASE_LINK" | "PIX", message? }`.
  - Se `PURCHASE_LINK`: cria registro com `status = "RESERVED"`.
  - Se `PIX`: exige `PixConfig` configurada com `pixKey` não vazia, gera BR Code estático com `amountCents = gift.priceCents`, salva `pixPayload` e cria com `status = "PENDING_PIX"`.
- `POST /api/contributions/:id/cancel`: dono da contribuição (se ainda `RESERVED` ou `PENDING_PIX`) ou `ADMIN`; altera status para `"CANCELLED"`, liberando a unidade do presente.
- `GET /api/admin/contributions`: `ADMIN`; lista todas as contribuições (filtrável por `status`, ex: `PENDING_PIX`).
- `POST /api/admin/contributions/:id/confirm`: `ADMIN`; marca como `"CONFIRMED"` e preenche `confirmedAt`.

### Configuração Pix (`/api/admin/pix-config`)
- `GET /api/admin/pix-config`: `ADMIN`; lê configuração atual.
- `PUT /api/admin/pix-config`: `ADMIN`; atualiza `pixKey`, `merchantName`, `merchantCity`, `txidPrefix`.

---

## 7. Gerador de Pix Estático (EMV BR Code)

Implementado em `server/src/lib/pix.ts` sem dependência externa pesada:
- Monta os campos EMVCo padrão Banco Central:
  - `00` Payload Format Indicator (`01`)
  - `26` Merchant Account Information (`00` = `br.gov.bcb.pix`, `01` = `pixKey`)
  - `52` Merchant Category Code (`0000`)
  - `53` Transaction Currency (`986` = BRL)
  - `54` Transaction Amount (ex: `"149.90"` a partir de `amountCents`)
  - `58` Country Code (`BR`)
  - `59` Merchant Name (normalizado sem acentos, max 25 chars)
  - `60` Merchant City (normalizado sem acentos, max 15 chars)
  - `62` Additional Data Field (`05` = txid alfanumérico, max 25 chars)
  - `63` CRC16-CCITT (`0xFFFF`, polinômio `0x1021`) em 4 hex maiúsculos.
- No frontend, o componente `PixModal` exibe o QR Code (renderizado a partir do `pixPayload`) e um botão "Copiar código Pix" com feedback visual imediato.

---

## 8. What's Left to the Builder

- Escolha da biblioteca de validação de schema na API (ex: `zod`) e biblioteca de QR Code no frontend (ex: `qrcode.react` ou `qrcode`).
- Definição detalhada de tokens visuais (paleta acolhedora de casa nova, tipografia, espaçamentos e micro-interações seguindo `ui-visual-composition`, `accessibility-inclusive-design` e `emil-design-eng`).
- Configuração exata de scripts npm (`concurrently` ou similar para `npm run dev` local) e `.env.example`.
