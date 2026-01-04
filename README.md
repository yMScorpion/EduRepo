# EduRepo

[![CI](https://github.com/yMScorpion/EduRepo/actions/workflows/ci.yml/badge.svg)](https://github.com/yMScorpion/EduRepo/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1)
![Redis](https://img.shields.io/badge/Redis-cache%20%26%20rate%20limit-DC382D)
![Observability](https://img.shields.io/badge/Observability-Prometheus%20%2B%20OTel-orange)

EduRepo é uma plataforma de repositórios acadêmicos com **versionamento real**, **governança**, **auditoria**, **segurança aplicada** e **experiência de publicação** pensada para instituições de ensino e pesquisa.  
O objetivo é simples: transformar a produção acadêmica (trabalhos, relatórios, PDFs, anexos e datasets) em um fluxo moderno, rastreável e sustentável — do rascunho à distribuição.

---

## Por que o EduRepo se destaca

Em vez de ser apenas “um lugar para fazer upload”, o EduRepo trata a produção acadêmica como um **ativo versionado e governado**:

- **Versionamento nativo** (tags, histórico e rastreabilidade) para trabalhos e anexos.
- **Uploads seguros e auditáveis** com fluxo `presign`/`complete`, verificação de integridade e trilha de eventos.
- **Idempotência de operações críticas** com deduplicação concorrente (reduz duplicidade e inconsistência sob carga).
- **Segurança por padrão**: CSRF, validação de payload, sanitização, rate limiting e RBAC.
- **Observabilidade** desde o começo: métricas Prometheus, logs estruturados e OTEL opcional.
- **Qualidade verificável**: suíte de testes (Vitest) e E2E (Playwright) + pipeline CI.

Se você é técnico: o EduRepo foi desenhado para “não te deixar no escuro” quando algo dá errado.  
Se você é educador/gestor: o EduRepo foi desenhado para virar **infraestrutura institucional**, com rastreabilidade e governança.

---

## O que já está pronto (estado atual)

O projeto está implementado como um **monólito Next.js (App Router)**, com API em `web/src/app/api/*` e UI em `web/src/app/*`.

- Autenticação: registro, login, logout, recuperação de senha.
- Perfil: `GET/PATCH /api/profile`.
- Repositórios: `POST/GET/PATCH/DELETE /api/repos/:id`, listagem por usuário.
- Colaboradores: roles e controle de acesso por repositório.
- Versões: criação e consulta por repositório; página pública de versão.
- Arquivos: `presign`, `complete`, `download` com URLs assinadas.
- Busca pública: `GET /api/search` com filtros, paginação e cache.
- Admin (inicial): moderação de arquivos e auditoria.

Documentos técnicos:
- API: `docs/api.md`
- Infra/Observabilidade: `docs/infra.md`, `infra/*`
- Status e decisões: `docs/status.md`
- ADR (decisões arquiteturais): `docs/adr/*`
- Diagrama: `docs/diagrams.html`

---

## Arquitetura (visão rápida)

**Camadas principais**
- UI + SSR/ISR: Next.js App Router
- API: rotas em `app/api/*` com validação e wrappers de métricas
- Persistência: PostgreSQL (Supabase) via Prisma
- Cache/rate limit: Redis (fallback em memória quando ausente)
- Storage de arquivos: compatível S3 (Backblaze B2 e/ou S3)
- Observabilidade: Prometheus + OTEL (opcional)

---

## Segurança (o que é aplicado na prática)

- **CSRF** em mutações autenticadas via header `x-csrf-token`.
- **Rate limiting** por rota (e por IP/ator), com persistência via Redis quando configurado.
- **Idempotência** com `Idempotency-Key` em rotas críticas e deduplicação concorrente.
- **Validação de payload** (`Content-Type`, limite de bytes e `Content-Length`).
- **Sanitização** e validações de `filename`/`storagePath` em fluxos de upload.
- **RBAC**: owner/maintainer/contributor/viewer + endpoints admin.

Detalhes e endpoints: `docs/api.md` e `web/README.md`.

---

## Como rodar (desenvolvimento)

Requisitos:
- Node.js 18+ (recomendado 20+)
- Banco PostgreSQL (Supabase ou local)
- (Opcional) Redis para rate limiting persistente
- (Opcional) storage S3-compatible (Backblaze B2/S3)

```bash
cd web
npm install
npm run dev
```

Endpoints úteis:
- `GET /api/health`
- `GET /api/metrics` (Prometheus)
- `GET /api/debug/env` (somente para depuração)

---

## Testes e qualidade

```bash
cd web
npm run test
npm run coverage
npx playwright test
npx tsc --noEmit
```

O pipeline em `.github/workflows/ci.yml` executa lint/test/build.

---

## Linha do tempo (andamento do projeto)

O andamento e decisões estão documentados em `docs/status.md`. Em alto nível:

- **Boot e arquitetura**: monólito Next.js + Prisma + Postgres; ADRs em `docs/adr/*`.
- **MVP funcional**: auth, perfil, CRUD de repositórios/versões/arquivos, busca pública.
- **Hardening**: segurança (CSRF, rate limit, validação), idempotência concorrente, auditoria e observabilidade.
- **Operação**: infraestrutura e dashboards previstos em `infra/*`, com base para SLOs/alertas.

---

## Changelog 

O changelog completo está em `CHANGELOG.md`. Abaixo, um resumo dos marcos recentes:

| Versão | Data | Destaques |
|---|---:|---|
| `0.1.4` | 2025-12-11 | Idempotência concorrente, auditoria estruturada, upload seguro, moderação, métricas e CSRF ampliado |
| `0.1.3` | 2025-12-09 | Logs JSON, métricas adicionais, idempotência em auth/reset, OTEL opcional |
| `0.1.2` | 2025-12-09 | Rate limiting persistente via Redis; presign B2 com SDK AWS |
| `0.1.1` | 2025-12-09 | Middleware de segurança, `/api/metrics`, `/api/debug/env`, melhorias de typecheck e CI |
| `0.1.0` | — | MVP: auth, perfil, repos, versões, arquivos, busca, observabilidade e CI |

---

## Roadmap (curto prazo)

- Melhorar busca (FTS/ranking e relevância por metadados).
- Evoluir painel admin (auditoria, moderação e relatórios).
- Fortalecer preservação digital (retenção, lifecycle e backups).
- Expandir integrações institucionais (autenticação federada e catálogos).

---

## Contribuição

- Issues e PRs são bem-vindos.
- Prefira mudanças pequenas e bem testadas (Vitest + Playwright quando aplicável).

---

## Licença

Licença customizada `EPU v1.1`: uso pessoal apenas (indivíduo), proíbe uso por empresas/instituições, proíbe demos/hospedagem na internet e permite demos locais. Se você modificar o código e usar a versão modificada, deve submeter as melhorias ao projeto. Veja `LICENSE`.
