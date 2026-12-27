# Presentes — Lista de Presentes (Jonas & May)

Monólito único com **Frontend** (`client/` — Vite + React + TypeScript) e **Backend/API** (`server/` — Node.js + Express + TypeScript + Prisma + SQLite) no mesmo repositório.

## Funcionalidades

- **Login único com roteamento por perfil**:
  - `ADMIN` (Jonas e May): Painel Administrativo (`/admin`) para cadastrar/editar presentes, configurar chave Pix e confirmar recebimentos.
  - `GUEST` (Convidados): Painel do Convidado (`/me`) para acompanhar reservas e pagamentos via Pix.
- **Tema Claro / Escuro automático**: segue `prefers-color-scheme` do sistema por padrão e permite alternância manual na barra superior.
- **Navegação responsiva**: barra horizontal no desktop e menu hambúrguer com drawer deslizante no mobile (`<= 768px`).
- **Links de afiliado preservados**: suporta **Shopee**, **Mercado Livre** e outras lojas mantendo a URL completa (parâmetros de rastreio intactos).
- **Pix estático com valor exato (EMV BR Code)**: gera QR Code e "Pix Copia e Cola" com o valor do item e fluxo de confirmação manual pelo casal.

---

## Setup Local

1. Copie `.env.example` para `.env` e ajuste `JWT_SECRET` e as senhas iniciais de admin se desejar:
   ```bash
   cp .env.example .env
   ```
2. Instale dependências e inicialize o banco SQLite:
   ```bash
   npm install
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
3. Rode API + Frontend juntos em desenvolvimento:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - API: `http://localhost:3001/api/health`

### Produção (instância única)
```bash
npm run build
npm start
```

### Deploy (VPS + GitHub Actions)
- **Workflow**: [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) executa testes, build e deploy automático a cada push na branch `main`.
- **Diretório na VPS**: `/opt/presentes`
- **Serviço systemd**: `presentes.service` (`/etc/systemd/system/presentes.service`)

---

## Fluxo de Trabalho & Qualidade (Git `main` apenas)

- **Branch única**: este repositório trabalha diretamente na branch **`main`** (sem `homolog`).
- **Portão de qualidade antes de concluir qualquer alteração**:
  1. Rodar `npm test` (Vitest backend + frontend) após a última edição.
  2. Rodar `npm run build` para garantir compilação limpa de `client` e `server`.
  3. Revisar `git status` para não deixar arquivos fora do escopo ou segredos (`.env`, `*.db`).
