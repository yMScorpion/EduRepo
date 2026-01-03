# API Reference — EduRepo

- Auth
  - POST `/api/auth/register` → `{ ok, userId }`
  - POST `/api/auth/login` → `{ ok }`
  - POST `/api/auth/logout` → `{ ok }`
  - POST `/api/auth/reset/request` → `{ ok }`
  - POST `/api/auth/reset/confirm` → `{ ok }`
- Perfil
  - GET/PATCH `/api/profile`
- Repositórios
  - POST `/api/repos`
  - GET/PATCH/DELETE `/api/repos/:id`
  - GET `/api/users/:userId/repos`
- Versões
  - POST/GET `/api/repos/:id/versions`
  - GET `/api/versions/:versionId`
- Arquivos
  - POST `/api/versions/:versionId/files/presign`
  - POST `/api/versions/:versionId/files/complete`
  - GET `/api/files/:fileId/download`
  - Download de arquivo suspenso retorna `423 Locked` com `{ ok:false, error:"suspended" }`
- Busca
  - GET `/api/search`
- Saúde e Métricas
  - GET `/api/health`
  - GET `/api/metrics`
- Auditoria e Admin
  - GET `/api/audit` (ADMIN) — filtros: `actorId`, `action`, `page`, `pageSize`
  - POST `/api/auth/logout/all` (ADMIN) — optional `?userId=` para logout massivo de um usuário
  - POST `/api/revalidate` (ADMIN) — query `?path=` para revalidar páginas ISR
  - GET `/api/moderation/files` (ADMIN) — lista infectados e total suspensos
  - POST `/api/moderation/files/:fileId/resolve` (ADMIN) — marca arquivo como limpo e remove suspensão

## Segurança e Políticas

- CSRF (`x-csrf-token`)
  - Obrigatório em mutações autenticadas: `PATCH /api/profile`, `PATCH/DELETE /api/repos/:id`, `POST /api/repos/:id/versions`, `POST /api/auth/logout`, `POST /api/versions/:versionId/files/presign`, `POST /api/versions/:versionId/files/complete`.
  - Token calculado via HMAC SHA-256 do cookie de sessão (`edurepo_session`) com `SESSION_SECRET`.
- Idempotência (`Idempotency-Key`)
  - Aplicada em criação: `POST /api/auth/register`, `POST /api/repos`, `POST /api/repos/:id/versions`, `POST /api/versions/:versionId/files/complete`.
  - Respostas deduplicadas sob concorrência com TTL padrão de 10 min.
- Rate limiting
  - `POST /api/versions/:versionId/files/presign`: 20 requisições por 60 s por IP.
  - `login`, `register`, `reset/request`: limites configuráveis via env (`RATE_LIMIT_*`), persistência em Redis quando disponível.
- Uploads — validações
  - `filename`: sem `/` ou `\`, máx. 255 caracteres.
  - `storagePath`: sem `..` ou `\`, não vazio, máx. 512 caracteres.
  - MIME permitido no presign: `application/pdf`, `application/zip`, `text/plain`, `image/png`, `image/jpeg`.
- Auditoria
  - Eventos registrados em storage durável (DB) e logs estruturados: `user_registered`, `repository_created`, `repository_updated`, `repository_deleted`, `collaborator_added`, `collaborator_updated`, `collaborator_removed`, `version_created`, `file_presign`, `file_created`, `file_head_failed`, `profile_updated`, `logout`, `logout_mass_user`, `logout_mass_all`.
  - Moderação de malware: `file_infected`, `file_suspended`, `file_download_blocked`, `file_review_resolved`.

## Headers e Idempotência

- `Idempotency-Key`: usar em requisições POST que criam recursos para garantir deduplicação e respostas idênticas sob concorrência.
  - Aplicável a: `POST /api/auth/register`, `POST /api/repos`, `POST /api/repos/:id/versions`, `POST /api/versions/:versionId/files/complete`.
  - Semântica: a primeira execução cria o recurso; chamadas concorrentes com a mesma chave retornam a mesma resposta. TTL padrão: 10 minutos. Persistência em DB/Redis para multi-instância.

- `x-csrf-token`: exigido em mutações autenticadas (ex.: criação de repositório/versão, atualização de repositório, colaboradores, completar arquivo).
  - Gerado no cliente a partir do cookie de sessão com HMAC SHA-256 usando `SESSION_SECRET_CURRENT` (aceita `SESSION_SECRET_PREVIOUS` durante janela de rotação).
  - Em rotas públicas ou não-autenticadas, a verificação pode ser dispensada.

- `x-edurepo-upload-token`: retornado no `presign` e exigido no `complete` para vincular intenção de upload (`storagePath`, MIME esperado) ao usuário autenticado; expira em ~10 min.

## Rate Limiting

- Rotas sensíveis como `register` e `reset/request` possuem rate limiting por IP com janela configurável.
- Persistente via Redis quando `REDIS_URL` está definido; fallback em memória quando ausente.

## Exemplos

```bash
# PATCH profile com CSRF
curl -X PATCH "http://localhost:3000/api/profile" \
  -H "content-type: application/json" \
  -H "cookie: edurepo_session=<cookie_value>" \
  -H "x-csrf-token: <csrf_token>" \
  -d '{"name":"Novo Nome"}'

# POST version com CSRF e Idempotency-Key
curl -X POST "http://localhost:3000/api/repos/123/versions" \
  -H "content-type: application/json" \
  -H "cookie: edurepo_session=<cookie_value>" \
  -H "x-csrf-token: <csrf_token>" \
  -H "Idempotency-Key: <uuid>" \
  -d '{"tag":"v1","label":"Primeira versão"}'

# POST files/complete com Idempotency-Key
curl -X POST "http://localhost:3000/api/versions/456/files/complete" \
  -H "content-type: application/json" \
  -H "cookie: edurepo_session=<cookie_value>" \
  -H "x-csrf-token: <csrf_token>" \
  -H "Idempotency-Key: <uuid>" \
  -d '{"filename":"paper.pdf","sizeBytes":12345,"type":"main","storagePath":"main/123/v1/paper.pdf"}'
```

Notas:
- `<csrf_token>` = HMAC-SHA256(`SESSION_SECRET`, valor do cookie `edurepo_session`).
- `<uuid>` pode ser qualquer identificador único estável por tentativa.
## Observabilidade
- Métricas adicionais:
  - `clamav_scan_total{status}` — contagem por status (`clean|infected|error|skip`)
  - `clamav_scan_duration_ms_sum{engine}` / `clamav_scan_duration_ms_count{engine}` — soma/contagem de duração por engine
  - `file_review_required_total{reason}` — arquivos que requerem revisão (ex.: `infected`)
  - `file_download_block_total{reason}` — downloads bloqueados (ex.: `suspended`)
  - `file_review_resolved_total{action}` — resoluções manuais feitas (`manual`)
