# EduRepo — Lista de Requisitos

## Requisitos Funcionais
- Cadastro e login de usuários (estudante, professor, pesquisador, admin opcional).
- Recuperação de senha por e-mail com token de expiração curta.
- Perfis de usuário com nome, instituição, bio, interesses e avatar.
- CRUD de Repositórios (Trabalhos): criar, visualizar, editar metadados e excluir.
- Metadados do trabalho: título, autores, coautores, orientador, resumo, palavras-chave, instituição, tipo de documento, ano.
- Controle de visibilidade: público e privado.
- Colaboradores com papéis: maintainer, contributor, viewer.
- Versionamento de trabalhos: criar versões (tag e label), histórico navegável.
- Upload de arquivos principais (PDF preferencial, DOCX permitido) e suplementares.
- Download de arquivos por versão específica.
- Busca simples por metadados: título, autor, palavra-chave, instituição, tipo e ano.
- (Opcional) Busca por texto completo em PDF via FTS5, se habilitado.
- Página de detalhes do trabalho com metadados, autores, orientador e lista de versões.
- Perfil público listando trabalhos públicos do usuário.

## Requisitos Não-Funcionais
- Simplicidade: monolito Next.js com PostgreSQL via Prisma e uploads em storage S3-compatível.
 - Segurança básica: senhas com bcrypt; cookies httpOnly; SameSite=Lax; CSRF em mutações autenticadas; validação de MIME e tamanho.
- Usabilidade: formulários com validação simples; preview de PDF quando possível.
- Desempenho: consultas com índices em campos de metadados mais usados.
- Disponibilidade: execução local (`npm run dev`) e deploy simples em uma única VM; pipeline CI com lint/test/build.
- Manutenibilidade: organização por módulos (auth, perfis, repositórios, versões, arquivos, busca).
- Privacidade: respeito à visibilidade privada; termos de uso e política de privacidade.
- Escalabilidade mínima: possibilidade de migrar de filesystem local para bucket no futuro.
- Observabilidade mínima: logs de acesso e erros; healthcheck e métricas Prometheus.
- Backup simples: instruções para backup do `uploads/` e do arquivo SQLite.

- Resiliência: rotas críticas com idempotência via `Idempotency-Key` com persistência em DB/Redis; rate limiting persistente e granular (rota/usuário) com fallback em memória; CSRF obrigatório em mutações autenticadas com suporte à rotação de segredo.

### Variáveis de Ambiente
- `REDIS_URL` — cache/rate/idempotência.
- `SESSION_TTL_DAYS`, `SESSION_SECRET_CURRENT`, `SESSION_SECRET_PREVIOUS` — sessão e CSRF.
- `JSON_BODY_LIMIT_BYTES` — limite de payload JSON.
- `CLAMAV_HOST`, `CLAMAV_PORT` — antivírus opcional.

## Restrições
- Sem Docker ou serviços externos complexos no MVP.
- Tamanho máximo de upload configurável (ex.: 50 MB por arquivo).
- Tipos de arquivos suportados: `.pdf`, `.docx` para principal; outros como suplementares.
- Sem processamento assíncrono (filas) no MVP; parsing de PDF opcional e síncrono.

## Critérios de Aceite (MVP)
- Usuário consegue cadastrar, logar e editar perfil.
- Usuário cria repositório com metadados mínimos e define visibilidade.
- Usuário cria versão, faz upload de arquivo principal e baixa o arquivo.
- Busca retorna resultados por título, autor e palavra-chave.
- Histórico de versões é visível e navegável.
