# EduRepo — Andamento, Decisões e Plano Estratégico

## Visão Geral
- Projeto orientado a repositórios acadêmicos com versionamento de trabalhos, metadados ricos, colaboradores e controle de visibilidade.
- Arquitetura monolítica baseada em Next.js (App Router) com Prisma + Supabase PostgreSQL; armazenamento de arquivos no Backblaze B2; cache em Redis; observabilidade via Grafana Cloud (OTLP).

## Decisões Tomadas
- Banco: Supabase PostgreSQL com PgBouncer e `connection_limit` para cenários serverless.
- Storage: Backblaze B2 (bucket privado), SSE-B2 habilitado; uploads/downloads via URLs assinadas.
- Cache: Redis gerenciado com eviction LRU e TTLs por tipo de dado.
- Observabilidade: envio direto OTLP para Grafana Cloud (sa-east-1), sem Collector próprio em produção.
- Segurança: cookies httpOnly, Secure (produção), SameSite=Lax; validação de MIME/tamanho; RBAC por colaborador/visibilidade.

## Infra Estruturada
- Supabase: projeto criado; `SUPABASE_URL` e `SUPABASE_DB_URL` preenchidos; `SERVICE_ROLE_KEY` apenas no backend.
- Backblaze B2: bucket `edurepo` privado com versionamento e CORS de `GET` restrito à origem do app.
- Redis: instância gerenciada com URL TLS e política de eviction ativada.
- Grafana Cloud: endpoint OTLP e token gerados; dashboards previstos (API, Cache, Storage, DB).

## Variáveis de Ambiente
- `.env` preenchido com credenciais e endpoints necessários.
- `NEXT_PUBLIC_APP_URL` pendente de domínio do frontend (usar `http://localhost:3000` no desenvolvimento).

## Progresso Atual
- Infraestrutura documentada (`docs/infra.md`) e configurada (Supabase, B2, Redis, Grafana Cloud).
- Observabilidade e dashboards prontos (`infra/otel`, `infra/prometheus`, `infra/grafana/dashboards`).
- Diagrama de arquitetura atualizado (`docs/diagrams.html`).
- Frontend iniciado (Next.js App Router) em `web/` com TS/Tailwind/ESLint.
- ORM e schema: Prisma configurado com `web/prisma/schema.prisma`; client gerado com sucesso (`npx prisma generate`).
- Migration inicial gerada como script SQL: `web/prisma/migrations/000_init.sql` (usar no Supabase SQL Editor).
31→- API: `/api/health` implementado; `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` funcionais.
32→- API: recuperação de senha implementada (`/api/auth/reset/request`, `/api/auth/reset/confirm`).
33→- API: perfil autenticado (`GET/PATCH /api/profile`) disponível.
34→- Páginas: `/register` e `/login` com formulários básicos integrados às rotas.

## Próximas Entregas (Fases)
- Fase 1 (Boot)
  - Inicializar projeto Next.js (TS, Tailwind, shadcn/ui), ESLint/Prettier.
  - Adicionar Prisma e definir `schema.prisma` conforme ER; gerar client; aplicar schema via Supabase SQL Editor com `000_init.sql`.
  - Implementar `lib/*` (db, auth, storage, cache, otel, mail, logger).
- Fase 2 (Autenticação e Perfil)
40→  - Rotas de registro/login/logout e recuperação de senha; envio de e-mail será integrado a SMTP.
41→  - Páginas `/register`, `/login`, `/reset`, `/reset/confirm`, `/settings/profile`, `/u/:username`.
- Fase 3 (Repositórios, Versões, Arquivos)
  - CRUD de repositórios, colaboradores (roles), versões; upload/download B2 com presign.
- Fase 4 (Busca e Páginas Públicas)
  - Endpoint de busca por metadados; páginas `/`, `/explore`, `/search`, `/r/:repoId`, `/r/:repoId/v/:versionId`.
 - Fase 5 (Segurança e Qualidade)
  - CSRF ampliado em mutações autenticadas; sanitização de entradas; rate limiting adicional; testes unitários/integrados/E2E.

## Planejamento Estratégico
- Objetivos: MVP funcional com foco em UX simples e responsiva, estabilidade e segurança básica.
- Roadmap (semanas)
  - S1: Boot + Prisma + Auth + Perfil básico.
  - S2: Repositórios/Colaboradores + Versões + Upload/Download.
  - S3: Busca + páginas públicas + preview PDF + observabilidade.
  - S4: Testes, acessibilidade e refinamentos.
- Critérios de qualidade: latência P95 < 500 ms, erros 5xx < 2%, cache com miss ratio < 40%.

## Riscos e Mitigações
- SMTP intermitente: fallback com log e re-tentativas; informar usuário.
- CORS B2: validar origem; apenas downloads via URL assinada; uploads sempre via backend.
- Limites de conexões: PgBouncer com `connection_limit=1` para rotas serverless; otimização de consultas.
- Crescimento de dados: lifecycle no B2 e índices no DB; monitoramento de uso.

## Observabilidade e Alertas
- Dashboards: API (RPS, latências, erros), Cache (hit/miss, evictions), Storage (taxas, falhas), DB (conexões, tempo de consulta).
- Alertas: P95 > 500 ms (10 min), 5xx > 2% (5 min), miss ratio > 40% (15 min), falhas upload > 1% (10 min).

## Backlog de Melhorias
- FTS (tsvector) em `abstract`/`keywords`.
- Cache com invalidação inteligente pós-mutações.
- ISR/SSG com revalidação on-demand em páginas públicas.
- Admin UI: moderação e relatórios.
- Acessibilidade avançada: testes de teclado e leitores de tela.

## Procedimentos Operacionais
- Backup/restore Supabase: testes trimestrais; PITR conforme plano do serviço.
- Restauração de arquivos B2: por versão; auditorias semestrais de acesso e lifecycle.
- Rotação de segredos: trimestral; logs de auditoria.

## Ações Requeridas (Admin Supabase)
- Aplicar `web/prisma/migrations/000_init.sql` no SQL Editor do Supabase para criar tabelas e índices.
- Após aplicar, validar `register/login/logout` e avançar para CRUD de repositórios/versões/arquivos.

## Convenções Técnicas
- TS estrito; Zod para validação; RHF em formulários.
- Cookies: httpOnly/Secure/SameSite=Lax; CSRF em endpoints sensíveis.
- Logs: pino com `requestId` e correlação em traces.
- Cache: TTLs alinhados a tipo de dados; namespaces `edurepo:cache:*`.
 - Rate limit: login, register e reset/request limitados a 10 requisições por 10 min por IP.
   - Presign de arquivos limitado a 20 requisições por 60 s por IP.
   - Persistente via Redis quando `REDIS_URL` está definido; fallback em memória caso contrário.

## Próximos Passos Imediatos
- Definir temporariamente `NEXT_PUBLIC_APP_URL=http://localhost:3000` para desenvolvimento.
- Inicializar projeto Next.js + Prisma; criar `schema.prisma` e migrations.
- Implementar módulos base (`lib/*`) e rotas de autenticação.
- Validar telemetria (Grafana), conexões B2/Supabase/Redis e fluxo de upload/download.

## Atualizações Recentes
- APIs adicionadas conforme plano:
  - Repositórios: `POST /api/repos`, `GET/PATCH/DELETE /api/repos/:id`, `GET /api/users/:userId/repos`.
  - Colaboradores: `POST /api/repos/:id/collaborators`, `DELETE /api/repos/:id/collaborators/:userId` (owner).
  - Versões: `POST/GET /api/repos/:id/versions`, `GET /api/versions/:versionId` (público bloqueado para repositórios privados).
  - Arquivos: `POST /api/versions/:versionId/files/presign`, `POST /api/versions/:versionId/files/complete`, `GET /api/files/:fileId/download`.
- Busca: `GET /api/search` com filtros e paginação (apenas públicos).
- Páginas Públicas e UX:
  - Home, Explore, Search, Repo, Version implementadas.
  - Tratamento de erros global (`error.tsx`, `not-found.tsx`) e loading state (`loading.tsx`).
  - Padronização de respostas e validação com utilitários (`lib/api.ts`, `lib/errors.ts`).
- Adapters unificados para storage/cache/mail/logger (`lib/adapters.ts`).
 - Métricas Prometheus em `/api/metrics` e spans leves (`lib/otel.ts`).
 - Rate limiting persistente implementado em `src/lib/rate.ts` e aplicado às rotas sensíveis.
 - Presign de B2 com imports estáticos do AWS SDK em `src/lib/storage.ts`.
 - Segurança
   - CSRF exigido em: `PATCH /api/profile`, `PATCH/DELETE /api/repos/:id`, `POST /api/repos/:id/versions`, `POST /api/auth/logout`, `POST /api/versions/:versionId/files/presign`, `POST /api/versions/:versionId/files/complete`.
   - Sanitização: remoção de `<` e `>`; `filename` sem `/` ou `\` (≤255), `storagePath` sem `..` ou `\` (≤512).
   - Rate limit no presign: 20 requisições por 60 s por IP; MIME permitido: `application/pdf`, `application/zip`, `text/plain`, `image/png`, `image/jpeg`.
 - Auditoria
   - Eventos registrados: `user_registered`, `repository_created`, `repository_updated`, `repository_deleted`, `collaborator_added`, `collaborator_updated`, `collaborator_removed`, `version_created`, `file_presign`, `file_created`, `profile_updated`, `logout`.
- Testes: Vitest configurado com cobertura; unitários iniciais em `src/lib/__tests__/*` e integração de busca.
- E2E: Playwright configurado com teste para `/api/health`.
- CI: pipeline GitHub Actions com lint, testes e build; artifacts de cobertura.

### Resiliência e Idempotência
- Idempotência com cache e deduplicação concorrente via `once()` nas rotas: `register`, `repos` (POST), `versions` (POST), `files/complete` (POST).
- Testes de concorrência N=10 para validar respostas idênticas sob o mesmo `Idempotency-Key`.

## Comunicação e Acompanhamento
- Atualizações semanais neste documento com marcos, bloqueios e decisões.
- Registro de riscos e ações corretivas sob “Riscos e Mitigações”.
- Diagrama e ADRs atualizados quando decisões estruturais forem tomadas.

## Checklist Final (MVP)
- [x] Autenticação e recuperação de senha
- [x] CRUD de repositórios, colaboradores, versões e arquivos
- [x] Busca pública com filtros e cache
- [x] Observabilidade básica (health, métricas) e spans
- [x] Testes unitários e integração mínima; E2E básico
- [x] Pipeline CI com lint/test/build

## Relatório — Fase 7 (Evidências e Estado Atual)

- Segurança
  - CSRF exigido em mutações autenticadas:
    - Profile PATCH: `web/src/app/api/profile/route.ts:44-46`
    - Repositório PATCH/DELETE: `web/src/app/api/repos/[id]/route.ts:47-50`, `web/src/app/api/repos/[id]/route.ts:74-77`
    - Versão POST: `web/src/app/api/repos/[id]/versions/route.ts:33-35`
    - Colaborador DELETE/POST: `web/src/app/api/repos/[id]/collaborators/[userId]/route.ts:27-31`, `web/src/app/api/repos/[id]/collaborators/route.ts:30-32`
    - Logout POST: `web/src/app/api/auth/logout/route.ts:7-9`
    - Presign/Complete POST: `web/src/app/api/versions/[versionId]/files/presign/route.ts:40-41`, `web/src/app/api/versions/[versionId]/files/complete/route.ts:34-35`
  - Sanitização e validações:
    - `filename` sem `/` ou `\`, máx. 255 (`web/src/app/api/versions/[versionId]/files/presign/route.ts:44-49`)
    - `storagePath` sem `..` ou `\`, não vazio, máx. 512 (`web/src/app/api/versions/[versionId]/files/complete/route.ts:41-43`)
    - MIME permitido no presign: PDF/ZIP/TXT/PNG/JPEG (`web/src/app/api/versions/[versionId]/files/presign/route.ts:24-25`)
  - Rate limiting por IP:
    - Login/Register/Reset: `web/src/app/api/auth/login/route.ts:13-15`, `web/src/app/api/auth/register/route.ts:14-16`, `web/src/app/api/auth/reset/request/route.ts:13-15`
    - Presign: `web/src/app/api/versions/[versionId]/files/presign/route.ts:28-31`
    - Parametrização por env para janela/limite: `web/src/lib/rate.ts:36-42`, `web/src/lib/rate.ts:61-63`

- Observabilidade
  - Logs estruturados em JSON (`web/src/lib/logger.ts:13-26`), wrapper com métricas por rota (`web/src/lib/api.ts:1-36`).
  - Métricas HTTP (p95, contadores, buckets) (`web/src/lib/metrics.ts:47-99`), métricas de DB via middleware Prisma (`web/src/lib/db.ts:30-57`).
  - Auditoria de mutações: `web/src/lib/audit.ts:10-11` com eventos `file_presign`, `file_created`, `version_created`, `collaborator_added/updated/removed`, `profile_updated`, `logout` (ver referências nas rotas).

- Qualidade
  - Testes passam: 38 testes em 18 arquivos (Vitest), incluindo concorrência com `Idempotency-Key` e validação de CSRF.
  - Typecheck sem erros (`npx tsc --noEmit`), lint ok (`npm run lint`).

- Riscos Conhecidos
  - Instalação npm com “Invalid Version” intermitente; mitigação documentada e recomendação de npm 9.x (`CHANGELOG.md:37`).

## Plano de Melhorias — Priorizado

- Alta
  - Persistir idempotência e auditoria em storage durável (Redis/DB) para multi-instância; retenção e consulta de eventos.
  - Verificação de conteúdo/segurança dos uploads: antivírus (ClamAV) e validação por assinatura; reforçar checagem de `sizeBytes`/`mimeType` na confirmação.
  - Rate limiting mais granular: chaves por rota e usuário; limites diferenciados por ação; expor métricas por chave.
  - Fortalecer sessão: TTL explícito, rotação de `SESSION_SECRET`, revogação proativa em logout massivo.

- Média
  - Parametrizar limite de `parseJson` via env; validar `Content-Length` inconsistências e rejeitar payloads sem header.
  - Cache e invalidação: ampliar estratégias pós-mutações (busca, perfis, páginas públicas); registrar métricas de invalidação.
  - Observabilidade: SLOs formais (latência p95, taxa de erro), alertas integrados; traços OTEL completos.

- Baixa
  - UI de admin para auditoria e moderação.
  - Acessibilidade e UX: testes de teclado e leitores de tela.
  - ISR/SSG com revalidação on-demand para páginas públicas.

### Fase 7 — Progresso
- Idempotência/auditoria duráveis: implementado com `IdempotencyRecord` e `AuditEvent` (DB) e leitura em rotas de criação; endpoint `GET /api/audit` adicionado.
- Upload seguro: `UploadIntent` com token em `presign`; validação `HEAD` S3 de `ContentLength`/`ContentType` e ClamAV (stub) em `complete`.
- Moderação de malware: suspensão automática (`File.suspended`) quando infectado, bloqueio de download (423), auditoria (`file_infected`, `file_suspended`, `file_download_blocked`) e página `/admin/moderation`.
- Endpoints de moderação: `GET /api/moderation/files`, `POST /api/moderation/files/:fileId/resolve` (ADMIN).
- Métricas adicionais: `clamav_scan_total`, `clamav_scan_duration_ms_*`, `file_review_required_total`, `file_download_block_total`, `file_review_resolved_total`.
- Rate limiting granular: função `allowActor` por rota/usuário e uso em `presign`.
- Sessão fortalecida: `SESSION_TTL_DAYS`, rotação de segredo (`SESSION_SECRET_CURRENT/PREVIOUS`), logout massivo `/api/auth/logout/all`.
- JSON/body: `parseJson` parametrizado (`JSON_BODY_LIMIT_BYTES`) e exigência de `Content-Length`.
- Cache/invalidação: métrica `cache_invalidate_total` e invalidações em mutações de versões/repos.
- Observabilidade: OTEL com auto-instrumentação; métricas p95/erro disponíveis em `/api/metrics`.
- Admin UI: página `/admin/audit` protegida por ADMIN.
- Acessibilidade: testes básicos com Playwright em login/explore.
- ISR/SSG: `revalidate=300` em páginas públicas e rota `/api/revalidate`.
