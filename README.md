# UrbanFlow Backend (`Hackaton2B`)

Monorepo de microservicios orientados a eventos para la **Plataforma Inteligente de Movilidad Urbana — UrbanFlow Technologies Ltda.**

## Inicio rapido

```bash
cp .env.example .env
npm install
npm run build:shared

# Levantar solo infraestructura (Redpanda, Postgres, TimescaleDB, Neo4j, MinIO)
npm run infra:up

# Levantar toda la plataforma con Docker Compose
npm run up
```

## Mapa de servicios, puertos, bases y responsables

| Servicio | Puerto | Prefijo Gateway | Base de Datos | HU | MVP | Resp. |
|---|---|---|---|---|---|---|
| `api-gateway` | `3000` | `/api/*` | Stateless (JWT) | HU-01 | Base | I1 |
| `simuladores` | `3010` | `/api/simuladores` | In-memory + Kafka | HU-02 | Base | I1 |
| `ms-telemetria` | `3001` | `/api/telemetria` | TimescaleDB (`urbanflow_telemetria`) | HU-03 | MVP 1 | I2 |
| `ms-rutas` | `3002` | `/api/rutas` | Neo4j (`bolt://neo4j:7687`) | HU-04 | MVP 1 | I2 |
| `ms-pagos` | `3003` | `/api/pagos` | PostgreSQL (`urbanflow_pagos`) | HU-05 | MVP 1 | I3 |
| `ms-auditoria` | `3004` | `/api/auditoria` | PostgreSQL append-only (`urbanflow_auditoria`) | HU-06 | MVP 4 | I3 |
| `ms-semaforos` | `3005` | `/api/semaforos` | PostgreSQL (`urbanflow_semaforos`) | HU-07 | MVP 2 | I4 |
| `ms-movilidad` | `3006` | `/api/movilidad` | PostgreSQL (`urbanflow_movilidad`) | HU-08 | MVP 2 | I4 |
| `ms-congestion` | `3007` | `/api/congestion` | TimescaleDB (`urbanflow_congestion`) + MinIO | HU-09 | MVP 3 | I5 |
| `ms-notificaciones` | `3008` | `/api/notificaciones` | PostgreSQL (`urbanflow_notificaciones`) + SSE | HU-10 | MVP 3 | I4 |
| `ms-analitica` | `3009` | `/api/analitica` | TimescaleDB (`urbanflow_analitica`) | HU-11 | MVP 3 | I5 |

## Roles de base de datos (HU-01 CA-02)

Cada servicio entra con su propio rol, que es dueño de su base y no puede conectarse a las demás. `urbanflow` queda solo como administrador.

| Rol | Contraseña | Base |
|---|---|---|
| `svc_telemetria`, `svc_congestion`, `svc_analitica` | `<rol>_pass` | TimescaleDB, `urbanflow_<servicio>` |
| `svc_pagos`, `svc_auditoria`, `svc_semaforos`, `svc_movilidad`, `svc_notificaciones` | `<rol>_pass` | PostgreSQL, `urbanflow_<servicio>` |
| `auditor_app` | `auditor_app_pass` | `urbanflow_auditoria`, solo `SELECT` e `INSERT` |

Los scripts `infra/*/02-roles.sql` solo corren con volúmenes nuevos: si ya levantaste antes, usa `npm run down` (borra los volúmenes) y luego `npm run up`.

## Simuladores (HU-02)

Detalle de endpoints y del catálogo común de paradas, corredores, líneas y semáforos en [docs/ARQUITECTURA.md](./docs/ARQUITECTURA.md).

## Topicos de Kafka (Redpanda)

1. `vehiculo.posicion` — `simuladores` -> `ms-telemetria`, `ms-congestion`, `ms-analitica`
2. `bus.retrasado` — `ms-telemetria` -> `ms-semaforos`, `ms-congestion`, `ms-analitica`
3. `emergencia.detectada` — `simuladores` -> `ms-semaforos`
4. `semaforo.comando` — `ms-semaforos` -> `simuladores` (NTCIP <= 256 bytes)
5. `semaforo.acuse` — `simuladores` (NTCIP) -> `ms-semaforos`
6. `congestion.prevista` — `ms-congestion` -> `ms-notificaciones`, `ms-analitica`
7. `bus.reenrutado` — `ms-congestion` -> `ms-notificaciones` (ciudadanos + conductores), `ms-auditoria`, `ms-analitica`
8. `tarifa.cambiada` — `ms-pagos` -> `ms-auditoria`
9. `viaje.pagado` — `ms-pagos` -> `ms-analitica`
10. `vehiculo.compartido.evento` — `ms-movilidad` -> `ms-analitica`

## Credenciales semilla (JWT Login: `POST /api/auth/login`)

Todos los usuarios semilla usan la contrasena `password123`:
- `ciudadano@urbanflow.bo` (`CIUDADANO`)
- `conductor@urbanflow.bo` (`CONDUCTOR`, `BUS-01`)
- `operador@urbanflow.bo` (`OPERADOR`)
- `analista@urbanflow.bo` (`ANALISTA`)
- `auditor@urbanflow.bo` (`AUDITOR`)

## Documentacion de arquitectura (`HU-12`)

- [Diagramas C4 (Nivel 1 y 2)](./docs/architecture/c4-diagrams.md)
- [Diagrama de secuencia de re-enrutamiento](./docs/architecture/sequence-rerouting.md)
- [Diagrama de despliegue en AWS](./docs/architecture/aws-deployment.md)
- [Modelo de datos del Data Lake](./docs/architecture/datalake-model.md)
- [ADRs](./docs/adrs/README.md)
