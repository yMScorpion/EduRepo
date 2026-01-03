# Benchmark Básico — EduRepo

## Procedimento
- Usar `curl` para medir latência P95 de endpoints principais:
  - `curl -w "time_total: %{time_total}\n" -o /dev/null -s http://localhost:3000/api/health`
  - `curl -w "time_total: %{time_total}\n" -o /dev/null -s "http://localhost:3000/api/search?q=test"`
- Repetir 50–100 vezes e calcular P95; registrar resultados.

### Concorrência Controlada (N=10)
- Validar deduplicação idempotente acionando 10 requisições simultâneas com o mesmo `Idempotency-Key` para rotas de criação.
- Esperado: todas retornam 201 com payload idêntico; apenas uma operação efetiva no backend.

## Metas
- P95 < 500 ms (em máquina local)
- Erros 5xx < 2%
