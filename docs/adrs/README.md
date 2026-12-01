# Architecture Decision Records (ADRs) — UrbanFlow (HU-12 CA-03)

| ID | Decision | Estado |
|---|---|---|
| ADR-001 | Event Streaming con Kafka (Redpanda local / AWS MSK en produccion) | Aceptado |
| ADR-002 | Persistencia Poliglota (1 BD aislada por microservicio) | Aceptado |
| ADR-003 | Neo4j como motor de grafos para rutas multimodales | Aceptado |
| ADR-004 | TimescaleDB para telemetria GPS, congestion y KPIs con agregaciones continuas | Aceptado |
| ADR-005 | Protocolo compacto NTCIP bidireccional <= 256 bytes con timeout de 3s | Aceptado |
| ADR-006 | Privacidad diferencial (ruido Laplace) y borrado de ubicaciones exactas al cerrar viaje | Aceptado |
| ADR-007 | Registro de auditoria append-only con cadena de hashes SHA-256 e idempotencia Kafka | Aceptado |

## Resumen de decisiones

### ADR-001: Kafka / Redpanda
- **Contexto:** Se requieren > 50.000 ev/s en hora pico y desacoplamiento entre telemetria, semaforos, congestion, notificaciones, auditoria y analitica.
- **Decision:** Event streaming sobre protocolo Kafka usando Redpanda en local (1 contenedor, baja RAM, sin ZooKeeper) y Amazon MSK en AWS.

### ADR-002: Persistencia Poliglota
- **Contexto:** El enunciado exige una base de datos independiente por microservicio segun el tipo de dato.
- **Decision:** PostgreSQL para transacciones ACID (pagos, auditoria append-only, semaforos, movilidad, notificaciones), TimescaleDB para series temporales (telemetria, congestion, analitica) y Neo4j para grafos de rutas.

### ADR-003: Neo4j para Rutas Multimodales
- **Contexto:** Calcular rutas combinando bus, metro, scooter y caminata optimizando 3 pesos (tiempo, costo, CO₂).
- **Decision:** Modelar paradas como nodos y tramos como relaciones con pesos multiples consultados via Cypher.

### ADR-004: TimescaleDB para Series Temporales
- **Contexto:** Ingesta continua cada 2s por vehiculo y calculo de KPIs por minuto/hora con retencion compactada > 7 dias.
- **Decision:** Hypertables con particionamiento temporal automatico y continuous aggregates sobre motor compatible con PostgreSQL/TypeORM.

### ADR-005: NTCIP Bidireccional <= 256 bytes
- **Contexto:** Red legacy de semaforos (20 anios) sobre 4G privada con limite estricto de 256 bytes.
- **Decision:** Codificacion JSON compacta con claves de 1 letra validada con `Buffer.byteLength(payload, 'utf8') <= 256` en emisor y simulador, mas topico de retorno `semaforo.acuse`.

### ADR-006: Privacidad Diferencial en Ubicaciones
- **Contexto:** RNF-4 prohibe retener ubicaciones exactas una vez finalizado el viaje activo.
- **Decision:** Al finalizar viaje en `ms-notificaciones`, se eliminan las coordenadas exactas del ciudadano y se agrega al conteo por zona aplicando ruido de distribucion Laplace `Lap(0, 1/epsilon)`.

### ADR-007: Auditoria Regulatoria Append-Only + Hash Chain
- **Contexto:** Auditoria trimestral obligatoria de re-enrutamientos y cambios de tarifa.
- **Decision:** Rol BD `auditor_app` sin permisos `UPDATE/DELETE`, trigger `prevent_audit_mutation()`, deduplicacion por `eventId` y encadenamiento SHA-256 verificable.
