# RSVP, Gerenciamento de Usuários & UX 100% PT-BR Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar confirmação de presença (RSVP) para convidados e painel admin, gerenciamento de usuários com redefinição de senha pelo admin, tradução 100% em português (PT-BR) de toda a interface e melhorias gerais de UX/fluidez.

**Architecture:** Extensão do monólito `casa` (Prisma SQLite + Express + React) com novo modelo `Rsvp` no Prisma, rotas `/api/rsvp` e `/api/admin/users`, e novas abas/seções no frontend (`/me`, `/admin` e `/`) usando o design system azul floral aquarela.

**Tech Stack:** Prisma (SQLite), Express, Zod, bcryptjs, Vitest, Supertest, React 19, TypeScript, Lucide Icons.

**Spec:** Baseado no pedido direto do usuário (2026-12-27) expandindo [2026-12-27-casa-gift-registry-design.md](file:///home/jonas/Documentos/Projetos/Sites/casa/docs/superpowers/specs/2026-12-27-casa-gift-registry-design.md).

## Global Constraints

- Manter monólito único na branch `main`.
- Toda a interface visível ao usuário (labels, status, tipos, mensagens de erro, datas) deve estar 100% em português (PT-BR), sem enums crus em inglês (`PIX`, `CANCELLED`, `RESERVED`, `PENDING_PIX`, `CONFIRMED`, `PURCHASE_LINK`).
- Admin nunca pode redefinir sua própria role para perder acesso acidentalmente, e `GUEST` nunca pode acessar `/api/admin/users`.
- Verificação obrigatória após a última edição: `npm test && npm run build`.

## Review Focus

- **Redefinição de senha por `GUEST`**: usuário comum tentando chamar `POST /api/admin/users/:id/reset-password` deve receber `403`.
- **Senha fraca na redefinição**: admin tentando definir senha com menos de 6 caracteres deve receber `400` claro em português.
- **RSVP duplicado por usuário**: mesmo usuário enviando RSVP duas vezes deve atualizar o registro existente (`upsert` por `userId`) em vez de duplicar ou falhar.
- **Contagem de acompanhantes no RSVP**: `companions` deve aceitar `0` até `10` (inteiro não-negativo); se `status === "NOT_GOING"`, acompanhantes deve ser tratado como `0`.
- **Enums em inglês vazando na UI**: nenhum status (`RESERVED`, `PENDING_PIX`, `CONFIRMED`, `CANCELLED`) ou tipo (`PURCHASE_LINK`, `PIX`) deve aparecer cru na tela.

---

### Task 1: Modelo `Rsvp` no Prisma + Rotas `/api/rsvp` (TDD)

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `server/src/routes/rsvp.ts`
- Modify: `server/src/app.ts`
- Test: `server/src/routes/__tests__/rsvp.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/rsvp/me` (autenticado) -> `{ rsvp }`
  - `PUT /api/rsvp/me` (autenticado: `{ status: 'GOING' | 'NOT_GOING', companions: number, note?: string }`) -> `{ rsvp }`
  - `GET /api/admin/rsvps` (admin) -> `{ rsvps, summary: { confirmedGuests, totalCompanions, totalPeople, declined } }`

- [ ] **Step 1: Adicionar modelo `Rsvp` em `prisma/schema.prisma` e rodar `npx prisma generate && npx prisma db push`**

Campos: `id`, `userId` (unique FK -> `User`), `status` (`"GOING" | "NOT_GOING"`), `companions` (Int, default 0), `note` (String?), `updatedAt` (DateTime).

- [ ] **Step 2: Escrever testes que falham em `server/src/routes/__tests__/rsvp.test.ts`**

Testar `PUT /api/rsvp/me` (cria e atualiza sem duplicar; força `companions: 0` quando `NOT_GOING`), `GET /api/rsvp/me`, e `GET /api/admin/rsvps` (rejeita `GUEST` com `403`, retorna resumo correto para `ADMIN`).

- [ ] **Step 3: Rodar testes para confirmar RED**

Run: `npm --workspace=server test -- src/routes/__tests__/rsvp.test.ts`

- [ ] **Step 4: Implementar `server/src/routes/rsvp.ts` e registrar em `server/src/app.ts`**

- [ ] **Step 5: Rodar testes para confirmar GREEN e commitar**

---

### Task 2: Gerenciamento de Usuários & Redefinição de Senha Admin (TDD)

**Files:**
- Modify: `server/src/routes/admin.ts`
- Test: `server/src/routes/__tests__/admin-users.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/admin/users?q=...` (admin) -> `{ users: { id, name, email, role, createdAt, rsvpStatus, contributionsCount }[] }`
  - `POST /api/admin/users/:id/reset-password` (admin, `{ newPassword }`) -> `{ ok: true }`

- [ ] **Step 1: Escrever testes que falham em `server/src/routes/__tests__/admin-users.test.ts`**

Testar listagem/busca por email, rejeição de `GUEST` (`403`), rejeição de senha < 6 chars (`400`), e login bem-sucedido do usuário com a nova senha após reset pelo admin.

- [ ] **Step 2: Rodar testes para confirmar RED**

- [ ] **Step 3: Implementar rotas em `server/src/routes/admin.ts` (incluindo `/rsvps` e `/users`)**

- [ ] **Step 4: Rodar testes para confirmar GREEN e commitar**

---

### Task 3: Frontend — 100% PT-BR, RSVP em `/me` e `/`, Aba Usuários + Presenças em `/admin`

**Files:**
- Modify: `client/src/api/client.ts`
- Modify: `client/src/pages/HomePage.tsx`
- Modify: `client/src/pages/GuestPanelPage.tsx`
- Modify: `client/src/pages/AdminPanelPage.tsx`
- Modify: `client/src/components/GiftActionModal.tsx`

**Interfaces:**
- Consumes: `api.rsvp` e `api.admin.users` / `api.admin.resetUserPassword` / `api.admin.listRsvps` em `client/src/api/client.ts`.

- [ ] **Step 1: Atualizar `client/src/api/client.ts` com tipos e métodos de RSVP e Admin Users**

- [ ] **Step 2: Traduzir 100% dos status/tipos em `AdminPanelPage.tsx` e melhorar UX de `HomePage.tsx` e `GiftActionModal.tsx`**

Garantir que `RESERVED` -> `"Reservado (Loja)"`, `PENDING_PIX` -> `"Pix aguardando confirmação"`, `CONFIRMED` -> `"Confirmado"`, `CANCELLED` -> `"Cancelado"`, `PURCHASE_LINK` -> `"Compra na loja"`, `PIX` -> `"Pix direto"`, e adicionar barra de progresso/resumo de presentes e atalho para confirmar presença na `HomePage.tsx`.

- [ ] **Step 3: Adicionar card de Confirmação de Presença (RSVP) em `GuestPanelPage.tsx` (`/me`)**

Permite escolher `"Sim, estarei lá!"` ou `"Infelizmente não poderei ir"`, número de acompanhantes e observação.

- [ ] **Step 4: Adicionar abas `Presenças (RSVP)` e `Usuários` em `AdminPanelPage.tsx` (`/admin`)**

Aba `Presenças`: resumo numérico (confirmados, acompanhantes, total de pessoas) + lista de respostas.
Aba `Usuários`: busca por nome/email + botão `"Redefinir senha"` com input inline e feedback claro.

- [ ] **Step 5: Rodar `npm test && npm run build`, commitar e enviar para `main`**
