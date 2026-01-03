# EduRepo — Web (Next.js App Router)

## Visão Geral

- Monolito Next.js com API em `app/api/*`, Prisma + Supabase PostgreSQL, páginas de autenticação básicas e endpoints iniciais.
- Armazenamento, cache e observabilidade estão descritos em `docs/infra.md` e serão integrados nas próximas fases.

## Requisitos

- Node.js 18+
- Variáveis de ambiente em `.env` (não versionado):
  - `DATABASE_URL` ou `SUPABASE_DB_URL`
  - `DIRECT_DATABASE_URL` (opcional)
  - `NEXT_PUBLIC_APP_URL` (ex.: `http://localhost:3000` em desenvolvimento)
  - `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME`
  - `REDIS_URL` (para rate limit persistente)

## Desenvolvimento

```bash
npm install
npm run dev
```

- Acesse `http://localhost:3000`.
- Endpoints úteis: `GET /api/health`, `GET /api/debug/env`.
 - Métricas Prometheus em `GET /api/metrics`.
 - Logs estruturados em JSON com `request_id`, `route`, `status`, `duration_ms` via `src/lib/logger.ts` e wrapper em `src/lib/api.ts`.

## Endpoints Implementados

- Auth
  - `POST /api/auth/register` — `{email,password,name}`
  - `POST /api/auth/login` — `{email,password}`
  - `POST /api/auth/logout`
  - `POST /api/auth/reset/request` — `{email}`
  - `POST /api/auth/reset/confirm` — `{token,newPassword}`
- Perfil
  - `GET /api/profile` — perfil do usuário autenticado
  - `PATCH /api/profile` — `{name?,institution?,bio?,interests?,avatarUrl?}`
- Saúde
  - `GET /api/health`

- Repositórios
  - `POST /api/repos` — `{title,abstract?,keywords?,institution?,docType?,year?,visibility('public'|'private')}`
  - `GET /api/repos/:id` — retorna apenas se `visibility=PUBLIC`
  - `PATCH /api/repos/:id` — owner atualiza metadados/visibilidade
  - `DELETE /api/repos/:id` — owner remove
  - `GET /api/users/:userId/repos` — lista públicos do usuário

- Colaboradores
  - `POST /api/repos/:id/collaborators` — `{userId,role('maintainer'|'contributor'|'viewer')}` (somente owner)
  - `DELETE /api/repos/:id/collaborators/:userId` — remove colaborador (somente owner)

- Versões
  - `POST /api/repos/:id/versions` — `{tag,label?,notes?}` (owner, maintainer ou contributor)
  - `GET /api/repos/:id/versions` — lista versões se repo público
  - `GET /api/versions/:versionId` — inclui `repository` e `files`, bloqueia se repo privado

- Arquivos
  - `POST /api/versions/:versionId/files/presign` — `{filename,mimeType,type('main'|'supplementary')}` → `{storagePath,signed:{url,method,headers}}`
  - `POST /api/versions/:versionId/files/complete` — `{filename,checksum?,sizeBytes,type,storagePath}` → persiste `File`
  - `GET /api/files/:fileId/download` — redireciona 302 para URL assinada

- Busca
  - `GET /api/search` — filtros `q, author, keyword, institution, docType, year, page, pageSize` (apenas públicos)

## Páginas

- `/register`, `/login` com formulários simples.

## Banco de Dados

- Prisma configurado em `src/lib/db.ts`.
- Schema em `prisma/schema.prisma`; migration SQL inicial em `prisma/migrations/000_init.sql`.
- Gere o client: `npx prisma generate`.

## Segurança

 - Cookies de sessão: httpOnly, `SameSite=Lax`, `Secure` em produção.
 - Não exponha segredos no cliente; mantenha `.env` fora do controle de versão.
 - Middleware de segurança adiciona CSP, nosniff, Referrer-Policy, Permissions-Policy.
 - CSRF exigido em rotas autenticadas de mutação via header `x-csrf-token` (HMAC do cookie de sessão com `SESSION_SECRET`).
   - Endpoints: `PATCH /api/profile`, `PATCH/DELETE /api/repos/:id`, `POST /api/repos/:id/versions`, `DELETE /api/repos/:id/collaborators/:userId`, `POST /api/auth/logout`, `POST /api/versions/:versionId/files/presign`, `POST /api/versions/:versionId/files/complete`.
 - Idempotência em rotas críticas com `Idempotency-Key` e deduplicação concorrente:
   - `POST /api/auth/register`, `POST /api/repos`, `POST /api/repos/:id/versions`, `POST /api/versions/:versionId/files/complete`
   - Implementado com cache + locks de requisições em `src/lib/cache.ts` (`once()`), TTL padrão 10 min, garantindo respostas idênticas sob concorrência.
- Validação de `Content-Type: application/json` e tamanho (1MB) em `parseJson`.
 - Sanitização de entradas: remoção de `<` e `>` e trimming em campos textuais.
 - Uploads
   - `filename` não pode conter `/` ou `\` e deve ter até 255 caracteres.
   - `storagePath` não pode conter `..` ou `\`, não pode ser vazio e deve ter até 512 caracteres.
   - MIME permitido no presign: `application/pdf`, `application/zip`, `text/plain`, `image/png`, `image/jpeg`.

## Storage (Backblaze B2 via S3)

- Presign estático usando `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner` em `src/lib/storage.ts`.
- Configure `B2_KEY_ID`, `B2_APPLICATION_KEY` e `B2_BUCKET_NAME`.
 - Retentativas com backoff em presign; logs de acesso.
 - Auditoria: eventos `file_presign` e `file_created` registrados em logs estruturados (JSON).

## Rate Limiting (Redis)

- Rate limit persistente quando `REDIS_URL` está definido (Upstash/Redis gerenciado). Fallback em memória quando ausente.
- Implementação em `src/lib/rate.ts`; rotas sensíveis (`login`, `register`, `reset/request`) usam `await allow(...)`.
 - Limites configuráveis via `RATE_LIMIT_LOGIN`, `RATE_LIMIT_REGISTER`, `RATE_LIMIT_RESET`.
 - Presign de arquivos: limitado a 20 requisições por 60 segundos por IP.
   - Variáveis: `RATE_LIMIT_PRESIGN` (padrão 20), `RATE_WINDOW_PRESIGN_MS` (padrão 60000).

## Testes

 - Typecheck: `npx tsc --noEmit`.
 - Unitários com Vitest: `npm run test` e cobertura `npm run coverage`.
 - E2E com Playwright: `npx playwright test`.
 - Testes de idempotência e concorrência (N=10) adicionados para rotas críticas.

## Próximos Passos

- Implementar CRUD de repositórios, colaboradores e versões.
- Integração com Backblaze B2 (presign/complete/download).
- Instrumentação OTel e métricas na Grafana Cloud.
