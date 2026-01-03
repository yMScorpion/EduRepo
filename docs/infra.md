# Infraestrutura — EduRepo

## Visão Geral
- Armazenamento: Backblaze B2 (S3 compatível), bucket privado com versionamento e lifecycle.
- Banco de Dados: Supabase PostgreSQL com backups e, se disponível, réplica de leitura.
- Cache: Redis gerenciado (ex.: Upstash) com políticas de eviction/TTL e métricas.
- Observabilidade: OTel Collector, Jaeger, Prometheus e Grafana (dashboards e alertas).
- Segurança: TLS em todos os serviços, SSE em storage, RBAC, rotação de segredos e isolamento de rede.

## 1) Backblaze B2 (S3) — Bucket e Políticas
### Criação do Bucket
- Nome: `edurepo`.
- Tipo: privado.
- Versionamento: habilitar preservação de versões de objetos.

### Chaves de Aplicação
- `edurepo-write`: permissão de escrita apenas no bucket `edurepo`, prefixo `main/` e `supp/`.
- `edurepo-read`: permissão de leitura apenas no bucket `edurepo`.

### Segurança
- Criptografia em repouso: habilitar SSE.
- Criptografia em trânsito: usar HTTPS.
- CORS: permitir origem `NEXT_PUBLIC_APP_URL` apenas para GET; uploads via URLs pré-assinadas.

### Lifecycle
- Manter últimas 10 versões de objetos; expurgar versões antigas após 180 dias.
- Mover suplementares grandes para classe de armazenamento mais barata após 30 dias.

### Convenção de Caminhos
- Principal: `main/{repoId}/{versionTag}/{filename}`.
- Suplementar: `supp/{repoId}/{versionTag}/{filename}`.

## 2) Supabase PostgreSQL — Configuração
### Provisionamento
- Criar projeto e obter `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
- Habilitar backups automáticos; ativar PITR se o plano suportar.

### Replicação e Backup
- Adicionar read-replica para consultas intensivas (se disponível).
- Retenção de backups: 30–90 dias.

### Performance
- Confirmar PgBouncer ativo.
- Pool Prisma: 10–20 conexões em produção.
- Índices: BTREE e GIN nos campos de busca.

### Segurança
- TLS obrigatório.
- Segregar `service_role` para backend e limitar `anon` ao mínimo.
- Rotação de credenciais trimestral.

## 3) Redis — Cache e Idempotência
### Provedor
- Usar instância gerenciada (Upstash).

### Políticas
- Eviction: `allkeys_lru` para caches gerais; `volatile_lru` quando TTL estiver definido.
- TTLs: 5–15 min para resultados de busca; 1–2 h para perfis públicos.

### Métricas
- Monitorar `hits`, `misses`, `evictions`, `used_memory`.
- Alertar quando `miss_ratio > 0.4` por 15 min.

### Segurança
- Conexão via TLS.
- Prefixos de chave: `edurepo:*`.

### Rate Limiting Persistente
- `REDIS_URL` habilita rate limit persistente com granularidade por rota/usuário.
- Chaves: `edurepo:ratelimit:{actor}:{routeOrAction}` (actor=`ip{ip}` ou `u{userId}`) com TTL igual à janela.
- Fallback em memória quando `REDIS_URL` não estiver definido ou indisponível.
- Variáveis: `RATE_LIMIT_*` e `RATE_WINDOW_*_MS` por ação.

### Idempotência Persistente
- Respostas de criação (register/repos/versions/files/complete) são persistidas em `IdempotencyRecord` (DB) com TTL e chave única.
- Cache durável opcional em Redis para replicação multi-instância.

## 4) Observabilidade — OTel, Jaeger, Prometheus, Grafana
### OTel Collector
- Instalar binário sem Docker.
- Receivers: OTLP gRPC/HTTP.
- Processors: `batch`, `memory_limiter`.
- Exporters: Jaeger (traces), Prometheus (metrics).
- TLS nos endpoints do Collector.

### Jaeger
- Implantação gerenciada.
- Retenção de spans: 7–14 dias.

### Prometheus
- Coletar métricas da API e do Collector.
- Recording rules para P95/P99.
- Exposição de métricas de aplicação em `/api/metrics` (formato texto Prometheus 0.0.4).

### Grafana
- Datasources: Prometheus e Jaeger.
- Dashboards: API, Cache, Storage, DB.
- Alertas: latência P95, erros 5xx, miss ratio cache, falhas de upload.

## 5) Segurança Transversal
- TLS end-to-end.
- SSE em storage.
- RBAC em B2, Grafana e Supabase.
- Rotação de segredos trimestral.
- Isolamento de rede com allowlist e autenticação forte.

### CSRF e Idempotência
- CSRF: validação por header `x-csrf-token` baseado em HMAC SHA-256 do cookie de sessão (`SESSION_SECRET`). Exigido em mutações autenticadas para mitigar Cross-Site Request Forgery.
- Idempotência: uso do header `Idempotency-Key` nas rotas de criação. Implementação com cache em memória e locks de requisição (`once()` em `web/src/lib/cache.ts`) que garantem deduplicação concorrente (TTL padrão de 10 min). Em deploy multi-instância, recomenda-se persistir os locks e respostas em Redis.

### Auditoria
- Eventos de auditoria registrados como logs estruturados (JSON) via `web/src/lib/audit.ts`.
- Cobertura: `user_registered`, `repository_created`, `repository_updated`, `repository_deleted`, `collaborator_added`, `collaborator_updated`, `collaborator_removed`, `version_created`, `file_presign`, `file_created`, `profile_updated`, `logout`.

## 6) Procedimentos Operacionais
### Provisionamento
- B2: criar bucket, chaves, CORS e lifecycle conforme seções acima.
- Supabase: criar projeto, ativar backups e réplica se aplicável.
- Redis: criar instância, definir eviction e TTLs.
- OTel: instalar binário, aplicar arquivo `infra/otel/collector.yaml`.
- Prometheus: aplicar `infra/prometheus/prometheus.yml`.
- Grafana: importar dashboards de `infra/grafana/dashboards/` e configurar alertas.

### Backup e Restore
- DB: testar restore trimestral.
- Storage: restaurar arquivos via versionamento quando necessário.

### Rotina
- Revisar alertas diariamente.
- Rotacionar credenciais trimestralmente.
- Auditar acessos semestrais.

## 7) Variáveis de Ambiente
- `B2_KEY_ID`, `B2_APPLICATION_KEY`.
- `SUPABASE_URL`, `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- `REDIS_URL`.
- `OTEL_COLLECTOR_ENDPOINT`.
- `GRAFANA_API_KEY`.
- `NEXT_PUBLIC_APP_URL`.
- `SESSION_SECRET_CURRENT`, `SESSION_SECRET_PREVIOUS`.
- `SESSION_TTL_DAYS`.
- `JSON_BODY_LIMIT_BYTES`.
- `CLAMAV_HOST`, `CLAMAV_PORT`.

## 8) Compatibilidade Frontend
- CORS
  - API: permitir origem `NEXT_PUBLIC_APP_URL`, métodos `GET,POST,PATCH,DELETE`, cabeçalhos `Content-Type, Authorization`.
  - B2: permitir `GET` a partir de `NEXT_PUBLIC_APP_URL` para downloads; uploads sempre via backend.
- Downloads
  - Fluxo: cliente chama `/api/files/:fileId/download` → backend gera URL assinada B2 → redireciona 302.
  - Validade curta (ex.: 5 min) para reforçar segurança.
- Uploads
  - Fluxo: cliente requisita `/api/versions/:versionId/files/presign` → envia arquivo direto para B2 usando URL assinada → backend confirma em `/complete` persistindo metadados.
- Preview PDF
  - Exibir em página de versão quando `mimeType=application/pdf` e tamanho adequado; fallback para download.

## 9) Teste de Validação
- Upload em B2 → persistência no DB → download com URL assinada.
- Busca com cache Redis e métricas visíveis em Grafana.
- Traces no Jaeger e métricas no Prometheus.
### Moderação e Malware
- Política: arquivos detectados como infectados ficam com `suspended=true` e entram em fila de revisão manual.
- Endpoints:
  - Listagem: `GET /api/moderation/files` (ADMIN) — últimos infectados e total suspenso.
  - Resolução manual: `POST /api/moderation/files/:fileId/resolve` (ADMIN) — remove suspensão.
- UI Admin: `/admin/moderation` exibe infectados e contagem de pendentes; downloads de arquivos suspensos são bloqueados com 423.

### Métricas de Moderação/ClamAV
- `clamav_scan_total{status}`
- `clamav_scan_duration_ms_sum{engine}` / `clamav_scan_duration_ms_count{engine}`
- `file_review_required_total{reason}`
- `file_download_block_total{reason}`
- `file_review_resolved_total{action}`
