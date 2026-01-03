# ADR 001 — Monólito Next.js com Prisma

Contexto: necessidade de entrega rápida de um MVP com stack web moderna.

Decisão: adotar monólito Next.js (App Router) com Prisma e PostgreSQL, rotas de API e módulos em `lib/*`.

Consequências: simplicidade operacional, menor sobrecarga de deploy; escalabilidade futura por sharding de rotas e serviços.
