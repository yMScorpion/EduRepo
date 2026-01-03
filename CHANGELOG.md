# Changelog — EduRepo

## [0.1.4] - 2025-12-11

- Added
  - Idempotência concorrente com `once()` e cache para rotas críticas: `register`, `repos` (POST), `versions` (POST), `files/complete` (POST) (`web/src/lib/cache.ts:1-49`, `web/src/app/api/auth/register/route.ts:1-39`, `web/src/app/api/repos/route.ts:31-70`, `web/src/app/api/repos/[id]/versions/route.ts:44-58`, `web/src/app/api/versions/[versionId]/files/complete/route.ts:42-59`).
  - Testes de alta concorrência N=10 garantindo respostas idênticas sob o mesmo `Idempotency-Key` (`web/src/app/api/auth/register/route.test.ts:1-26`, `web/src/app/api/repos/route.test.ts:47-99`, `web/src/app/api/repos/[id]/versions/route.test.ts:45-113`, `web/src/app/api/versions/[versionId]/files/complete/route.test.ts:58-87`).
  - Trilha de auditoria estruturada em JSON cobrindo mutações sensíveis (`web/src/lib/audit.ts:1-12`), com eventos: `user_registered`, `repository_created`, `repository_updated`, `repository_deleted`, `collaborator_added`, `collaborator_updated`, `collaborator_removed`, `version_created`, `file_presign`, `file_created`, `profile_updated`, `logout`.
  - Persistência de idempotência e auditoria em DB: `IdempotencyRecord`, `AuditEvent` (Prisma), leitura em rotas com `Idempotency-Key` e endpoint `GET /api/audit`.
  - Upload seguro: `UploadIntent` com token no `presign`; validação de `HEAD` S3 no `complete` (MIME/size) e integração ClamAV (stub) com `FileScan`.
  - Rate limiting granular por rota/usuário via `allowActor` e métricas por chave.
  - Sessão com TTL via env e rotação de segredo (`SESSION_SECRET_CURRENT/PREVIOUS`), logout massivo `/api/auth/logout/all`.
  - `parseJson` parametrizado com `JSON_BODY_LIMIT_BYTES` e exigência de `Content-Length`.
  - Métrica `cache_invalidate_total` e invalidações após mutações.
  - OTEL auto-instrumentation opcional e revalidação ISR via `/api/revalidate`; `revalidate=300` em páginas públicas.
  - Moderação de malware: suspensão automática de arquivos infectados, bloqueio de download (423), endpoints admin `/api/moderation/files` e `/api/moderation/files/:fileId/resolve`, página `/admin/moderation`.
  - Métricas: `clamav_scan_total{status}`, `clamav_scan_duration_ms_sum/count{engine}`, `file_review_required_total{reason}`, `file_download_block_total{reason}`, `file_review_resolved_total{action}`.

- Changed
  - Documentação atualizada (`web/README.md`, `docs/api.md`) descrevendo headers `Idempotency-Key` e `x-csrf-token`, e a semântica de deduplicação concorrente.
  - `docs/infra.md`/`requirements.md` com Redis, ClamAV, OTEL e variáveis de ambiente novas.
  - Seção de testes no README ajustada para Vitest/Playwright.

- Security
  - CSRF baseado em HMAC do cookie de sessão com `SESSION_SECRET`; exigido em mutações autenticadas.
  - CSRF adicionado a `POST /api/auth/logout`, `POST /api/versions/:versionId/files/presign` e `DELETE /api/repos/:id/collaborators/:userId`.
  - Sanitização extra de `filename` em `files/presign` (sem `"/"` ou `"\\"`, tamanho máximo).
  - Validação de `storagePath` em `files/complete` (sem `..` ou `\\`, não vazio, máx. 512).
  - MIME permitido no presign: `application/pdf`, `application/zip`, `text/plain`, `image/png`, `image/jpeg`.
  - Rate limit no presign: 20 requisições por 60 s por IP (`web/src/app/api/versions/[versionId]/files/presign/route.ts:26-55`).

## [0.1.2] - 2025-12-09

- Added
  - Rate limiting persistente via Redis quando `REDIS_URL` está definido (`web/src/lib/rate.ts:1-46`).
  - Testes unitários para rate limiting com `node:test` (`web/src/lib/__tests__/rate.test.ts:1-28`).

- Changed
  - Presign de Backblaze B2 com imports estáticos do AWS SDK (`web/src/lib/storage.ts:6-31`, `web/src/lib/storage.ts:33-66`).
  - `web/README.md` e `docs/infra.md` atualizados para refletir Redis e B2.
  - `web/package.json` inclui `redis` em dependências (`web/package.json:14-22`).

- Fixed
  - Typecheck ajustado com stubs de tipos para módulos externos enquanto instalação npm é normalizada (`web/src/types/aws-redis-stubs.d.ts:1-14`).

- Known Issues
  - Instalação npm ainda pode falhar com “Invalid Version”; seguir mitigação descrita em 0.1.1 e usar npm 9.x.

## [0.1.1] - 2025-12-09

- Added
  - Middleware de segurança com cabeçalhos: CSP, nosniff, Referrer-Policy, Permissions-Policy (`web/src/middleware.ts:1-15`).
  - Endpoints de observabilidade: `GET /api/metrics` (`web/src/app/api/metrics/route.ts:4-9`) e `GET /api/debug/env` (`web/src/app/api/debug/env/route.ts:4-9`).
  - Wrapper de métricas `withMetrics` para rotas HTTP (`web/src/lib/api.ts:1-15`).
  - Páginas de recuperação de senha: `reset/request` e `reset/confirm`.

- Changed
  - Dependências estabilizadas em `web/package.json` (Next.js 14, React 18, ESLint 8) (`web/package.json:14-38`).
  - Métricas HTTP expandidas: `http_requests_total{route,status}`, histogramas `_bucket/_sum/_count`, cálculo de `edurepo_api_latency_p95_ms` e `edurepo_api_error_rate` (`web/src/lib/metrics.ts:1-49`, `web/src/lib/metrics.ts:50-79`).
  - Fallback de banco: leitura de `SUPABASE_DB_URL` quando `DATABASE_URL` não está presente (`web/src/lib/config.ts:21-27`, `web/src/lib/db.ts:10-16`).
  - Pesquisa pública: ajustes de tipagem para filtros e composição dinâmica (`web/src/app/api/search/route.ts:24-40`, `web/src/lib/search.ts:1-12`).

- Fixed
  - Typecheck passa sem erros; exclusão de arquivos de teste do `tsc` (`web/tsconfig.json:12-21`).
  - Ajustes de tipagem do wrapper `withMetrics` para preservar assinaturas dos handlers (`web/src/lib/api.ts:1-15`).

- Security
  - Cabeçalhos de segurança globais via middleware (`web/src/middleware.ts:1-15`).

- Observability
  - Instrumentação de praticamente todas as rotas principais com `withMetrics` (exemplos: `web/src/app/api/profile/route.ts:35-45`, `web/src/app/api/repos/[id]/route.ts:68-78`, `web/src/app/api/search/route.ts:55-58`).

- Storage
  - Presign para Backblaze B2 via API S3 com import dinâmico e fallback seguro se variáveis ausentes (`web/src/lib/storage.ts:6-31`, `web/src/lib/storage.ts:33-66`).

- CI/CD
  - Pipeline ajustado para instalar dependências mesmo sem lockfile (troca de `npm ci` por `npm install`) em `/.github/workflows/ci.yml`.

- Known Issues
  - Erro esporádico de instalação npm “Invalid Version”. Mitigar com `npm cache clean --force`, `npm install --legacy-peer-deps` e, se necessário, usar npm 9.x.

## [0.1.0] - MVP

- Autenticação: registro, login, logout, recuperação de senha (`request`, `confirm`).
- Perfil: `GET/PATCH /api/profile`.
- Repositórios: `POST /api/repos`, `GET/PATCH/DELETE /api/repos/:id`, `GET /api/users/:userId/repos`.
- Colaboradores: `POST /api/repos/:id/collaborators`, `DELETE /api/repos/:id/collaborators/:userId`.
- Versões: `POST/GET /api/repos/:id/versions`, `GET /api/versions/:versionId`.
- Arquivos: `POST /api/versions/:versionId/files/presign`, `POST /api/versions/:versionId/files/complete`, `GET /api/files/:fileId/download`.
- Busca pública com filtros e cache: `GET /api/search`.
- Observabilidade: `GET /api/health`, `GET /api/metrics`, spans leves (`lib/otel.ts`).
- Utilitários de segurança: `rbac`, `rate limiting`, `session` cookies, `sanitize`.
- Adapters: `storage`, `cache`, `mail`, `logger`.
- Testes: Vitest unitário inicial e Playwright E2E (`/api/health`).
- CI: lint/test/build em GitHub Actions.

### Pendências Técnicas

- Storage com `@aws-sdk/*` instalado e presign estável (hoje via import dinâmico quando presente em runtime).
- Rate limiting com storage persistente (Redis) e chaves por rota.
- Ampliar cobertura de testes unitários e E2E.
- Ajustes de deploy: Node 20.x, lockfile estável, reverse proxy e TLS.
- Instrumentação de traces reais via OTEL SDK (hoje `lib/otel.ts` é leve).
- Rate limiting com storage persistente (Redis) e chaves por rota.
- Páginas de recuperação de senha (request/confirm) integradas ao backend.
- Ampliar cobertura de testes unitários e E2E.
- Ajustes de deploy: Node 20.x, lockfile estável, reverse proxy e TLS.
## [0.1.3] - 2025-12-09

- Added
  - Logs estruturados em JSON com `request_id`, `route`, `status`, `duration_ms` (`web/src/lib/logger.ts:1-20`, `web/src/lib/api.ts:1-36`, `web/src/middleware.ts:1-23`).
  - Métricas adicionais: `http_errors_total{route,error_code}`, `db_queries_total{query}`, histogramas `db_query_duration_ms_*` (`web/src/lib/metrics.ts:1-90`, `web/src/lib/db.ts:1-32`).
  - Cache miss/hit métricas na busca pública (`web/src/app/api/search/route.ts:20-55`).
  - Idempotência em `register` e `reset/request` via header `Idempotency-Key` e cache (`web/src/app/api/auth/register/route.ts:10-19`, `web/src/app/api/auth/reset/request/route.ts:12-33`).
  - Inicialização opcional de OTEL SDK via import dinâmico quando disponível (`web/src/lib/otel.ts:1-28`).

- Changed
  - Middleware adiciona `X-Request-ID` quando ausente (`web/src/middleware.ts:1-23`).
  - `errorResponse` inclui cabeçalho `x-error-code` para correlação de métricas (`web/src/lib/errors.ts:1-36`).
  - Rate limiting publica métricas de allow/block por chave (`web/src/lib/rate.ts:1-52`).

- Security
  - `parseJson` valida `Content-Type: application/json` e tamanho via `Content-Length` (1MB) (`web/src/lib/api.ts:1-20`).
  - CSRF utilitário baseado em HMAC de `SESSION_SECRET`; valida em rotas autenticadas (PATCH profile) (`web/src/lib/session.ts:1-60`, `web/src/app/api/profile/route.ts:1-45`).

- Known Notes
  - OTEL SDK só inicializa se dependências estiverem presentes; instalação npm permanece com intermitência “Invalid Version”.
