# UrbanFlow — Arquitectura

Plataforma inteligente de movilidad urbana: rutas multimodales, rastreo en tiempo real, pago unificado, semáforos inteligentes, movilidad compartida, predicción de congestión, notificaciones, KPIs y trazabilidad regulatoria.

**Estilo:** microservicios orientados a eventos sobre Kafka (Redpanda en local), con una base de datos propia por servicio según el tipo de dato.

**Repositorios**
- Backend: https://github.com/AlanMC7650/Hackaton2B
- Frontend: https://github.com/AlanMC7650/Hackaton2F

## Servicios, puertos y bases

| Servicio | Puerto | Base | Motor | HU | Resp. |
|---|---|---|---|---|---|
| api-gateway | 3000 | — | JWT sin estado | HU-01 | I1 |
| simuladores | 3010 | — | en memoria | HU-02 | I1 |
| ms-telemetria | 3001 | `urbanflow_telemetria` | TimescaleDB | HU-03 | I2 |
| ms-rutas | 3002 | grafo | Neo4j | HU-04 | I2 |
| ms-pagos | 3003 | `urbanflow_pagos` | PostgreSQL | HU-05 | I3 |
| ms-auditoria | 3004 | `urbanflow_auditoria` | PostgreSQL, solo inserción | HU-06 | I3 |
| ms-semaforos | 3005 | `urbanflow_semaforos` | PostgreSQL | HU-07 | I4 |
| ms-movilidad | 3006 | `urbanflow_movilidad` | PostgreSQL | HU-08 | I4 |
| ms-congestion | 3007 | `urbanflow_congestion` | TimescaleDB + MinIO | HU-09 | I5 |
| ms-notificaciones | 3008 | `urbanflow_notificaciones` | PostgreSQL + SSE | HU-10 | I4 |
| ms-analitica | 3009 | `urbanflow_analitica` | TimescaleDB | HU-11 | I5 |

## Tópicos de Kafka

| Tópico | Particiones | Clave | Publica | Consume |
|---|---|---|---|---|
| `vehiculo.posicion` | 6 | vehiculoId | simuladores | ms-telemetria, ms-congestion, ms-analitica |
| `bus.retrasado` | 3 | vehiculoId | ms-telemetria | ms-semaforos, ms-congestion, ms-analitica |
| `emergencia.detectada` | 3 | emergenciaId | simuladores | ms-semaforos |
| `semaforo.comando` | 3 | semaforoId | ms-semaforos | simuladores (NTCIP) |
| `semaforo.acuse` | 3 | semaforoId | simuladores (NTCIP) | ms-semaforos |
| `congestion.prevista` | 3 | corredorId | ms-congestion | ms-notificaciones, ms-analitica |
| `bus.reenrutado` | 3 | vehiculoId | ms-congestion | ms-notificaciones, ms-auditoria, ms-analitica |
| `tarifa.cambiada` | 1 | tarifaId | ms-pagos | ms-auditoria |
| `viaje.pagado` | 3 | viajeId | ms-pagos | ms-analitica |
| `vehiculo.compartido.evento` | 3 | vehiculoId | ms-movilidad | ms-analitica |

Los tipos de cada evento están en `packages/shared/src/kafka/events.ts`.

## Catálogo común de la ciudad

`packages/shared/src/catalogo/catalogo.ts` define los ids que usa todo el equipo:

- **25 paradas** (`P01`–`P25`), iguales a la semilla de Neo4j.
- **5 corredores** (`COR-01`–`COR-05`), iguales al data lake.
- **7 líneas**: 5 de bus (`B-01`, `B-02`, `B-03`, `B-04`, `B-08`) y 2 de metro (`M-01`, `M-02`), con su recorrido de paradas.
- **15 semáforos** (`SEM-01`–`SEM-15`), cada uno con su corredor y su parada más cercana.

## Simuladores (HU-02)

Prefijo en el gateway: `/api/simuladores`.

| Método y ruta | Qué hace |
|---|---|
| `GET /status` | Flota, estado del GPS y últimos comandos NTCIP |
| `GET /catalogo` | Paradas, corredores, líneas y semáforos |
| `POST /retraso` `{ vehiculoId, retrasoMinutos }` | Frena el bus hasta acumular ese retraso |
| `POST /retraso/reset` | Devuelve la flota a su horario y apaga la hora pico |
| `POST /emergencia` `{ tipoEmergencia, corredorId }` | Publica `emergencia.detectada` |
| `POST /hora-pico` `{ corredorId, activo }` | Baja la velocidad del corredor para provocar congestión |
| `GET /semaforos` | Estado de los 15 semáforos en el controlador simulado |
| `GET /proveedores/:proveedor/vehiculos` | 30 scooters y bicicletas (`rolla`, `pedalea` o `todos`) |
| `POST /proveedores/:proveedor/desbloquear` `{ vehiculoId }` | Éxito, salvo si el id termina en 9 |

Comportamiento del NTCIP: rechaza los comandos de más de 256 bytes con `motivo: 'EXCEDE_256_BYTES'`, responde entre 200 y 800 ms y no responde el 5 % de las veces.

## Documentos

- [C4 nivel 1 y 2](./architecture/c4-diagrams.md)
- [Secuencia del re-enrutamiento](./architecture/sequence-rerouting.md)
- [Despliegue en AWS](./architecture/aws-deployment.md)
- [Modelo del data lake](./architecture/datalake-model.md)
- [ADRs](./adrs/README.md)
- Diagramas en PNG: [`docs/diagramas/`](./diagramas/)
