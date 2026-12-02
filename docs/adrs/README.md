# Architecture Decision Records — UrbanFlow (HU-12 CA-03)

| ID | Decisión | Estado |
|---|---|---|
| ADR-001 | Microservicios con event streaming en Kafka, implementado con Redpanda | Aceptado |
| ADR-002 | Persistencia políglota: una base por microservicio según el tipo de dato | Aceptado |
| ADR-003 | Neo4j para rutas multimodales | Aceptado |
| ADR-004 | TimescaleDB para telemetría, congestión y analítica | Aceptado |
| ADR-005 | Integración NTCIP con mensajes compactos de 256 bytes como máximo | Aceptado |
| ADR-006 | Privacidad: ubicación solo durante el viaje activo y anonimización al cerrarlo | Aceptado |
| ADR-007 | Trazabilidad regulatoria: registro de solo inserción con cadena de hashes | Aceptado |
| ADR-008 | Login en el gateway con usuarios semilla, como simplificación del MVP | Aceptado |
| ADR-009 | Escalado a 50 000 eventos/s: particiones por vehículo y servicios sin estado | Aceptado |

---

## ADR-001 · Kafka con Redpanda

- **Contexto:** la telemetría de 4 500 buses y el metro, los semáforos, la congestión, las notificaciones, la auditoría y la analítica reaccionan a los mismos hechos. En hora pico llegan más de 50 000 eventos por segundo, y el kata exige event streaming con Kafka.
- **Decisión:** los servicios publican hechos en 11 tópicos de Kafka y no se llaman entre sí para el flujo principal. En local se usa Redpanda, que habla el protocolo de Kafka en un solo contenedor y sin ZooKeeper; en AWS, Amazon MSK. Todos usan el mismo cliente `kafkajs` de `@urbanflow/shared`.
- **Consecuencias:** + un servicio caído no frena a los demás, y los eventos se pueden volver a procesar. − hay consistencia eventual, y los consumidores tienen que ser idempotentes (`eventId`).

## ADR-002 · Persistencia políglota

- **Contexto:** el kata pide una base por microservicio, elegida según el tipo de dato.
- **Decisión:** PostgreSQL para lo transaccional (pagos, auditoría, semáforos, movilidad, notificaciones), TimescaleDB para series de tiempo (telemetría, congestión, analítica), Neo4j para el grafo de rutas y MinIO/S3 para el data lake. Cada servicio tiene su propia *database* y ninguno lee la de otro: los datos ajenos llegan por eventos.
- **Consecuencias:** + cada motor se usa en lo que hace bien, y los servicios se despliegan por separado. − hay más motores que operar, y no hay joins entre servicios.

## ADR-003 · Neo4j para rutas

- **Contexto:** hay que combinar bus, metro, scooter y caminata y elegir la opción más rápida, la más barata y la de menos CO₂.
- **Decisión:** las paradas son nodos `Parada` y los tramos son relaciones `CONECTA` con `modo`, `tiempoMin`, `costo` y `co2Gramos`. Los caminos se buscan con Cypher y se ordenan por cada uno de los tres pesos. La semilla (`infra/neo4j/seed-routes.cypher`) usa `MERGE`, así que se puede correr varias veces.
- **Consecuencias:** + las consultas de caminos son naturales y rápidas. − el equipo tiene que aprender Cypher, y no se usa TypeORM en este servicio.

## ADR-004 · TimescaleDB

- **Contexto:** cada vehículo envía su posición cada 2 s, y los KPIs se calculan por minuto y por hora.
- **Decisión:** hypertables particionadas por tiempo, agregaciones continuas para KPIs y compactación de las posiciones de más de 7 días. Como es PostgreSQL, TypeORM funciona igual.
- **Consecuencias:** + SQL conocido con rendimiento de serie temporal. − las hypertables se crean con SQL en la migración, no con decoradores.

## ADR-005 · NTCIP de 256 bytes

- **Contexto:** los semáforos tienen 20 años y reciben comandos por una red 4G privada que limita cada mensaje a 256 bytes.
- **Decisión:** el comando viaja como JSON compacto con claves de una letra (`c, s, p, a, d, t`). `ms-semaforos` lo valida con `Buffer.byteLength(payload) <= 256` antes de publicar, y el simulador lo vuelve a validar y rechaza lo que excede. Cada comando espera su `semaforo.acuse`; si no llega en 3 s, se marca como fallido.
- **Consecuencias:** + nunca se envía un mensaje que el controlador vaya a descartar. − hay que mantener el formato compacto y probar su tamaño.

## ADR-006 · Privacidad de ubicaciones

- **Contexto:** la ubicación exacta de un ciudadano es un dato sensible; la regulación solo permite usarla mientras dura su viaje.
- **Decisión:** `ms-notificaciones` guarda ubicaciones solo con un viaje activo. Al cerrarlo, borra las coordenadas exactas y deja un conteo por zona con ruido de Laplace (`privatizeCount`). Los eventos (`viaje.pagado`) y el data lake no llevan el id del ciudadano ni coordenadas de personas.
- **Consecuencias:** + no se puede rastrear a una persona después de su viaje. − las métricas por zona son aproximadas.

## ADR-007 · Auditoría de solo inserción con cadena de hashes

- **Contexto:** el ente regulador audita cada trimestre los re-enrutamientos y los cambios de tarifa, y necesita una prueba de que nadie los alteró.
- **Decisión:** `ms-auditoria` usa el rol `auditor_app`, que solo tiene `SELECT` e `INSERT`, y un trigger `prevent_audit_mutation()` como segunda barrera. Cada registro guarda `SHA-256(hashAnterior + evento)`, y un endpoint recorre la cadena y señala dónde se rompe. Un `eventId` repetido no se inserta dos veces.
- **Consecuencias:** + cualquier alteración se detecta. − las inserciones tienen que ser secuenciales para mantener la cadena.

## ADR-008 · Login en el gateway con usuarios semilla

- **Contexto:** ningún MVP incluye la gestión de usuarios, pero todas las pantallas dependen del rol.
- **Decisión:** el gateway expone `POST /api/auth/login` con un usuario semilla por rol (`CIUDADANO`, `CONDUCTOR`, `OPERADOR`, `ANALISTA`, `AUDITOR`), firma un JWT y reenvía `X-User-Id` y `X-User-Rol` a los servicios. No hay un servicio de usuarios.
- **Consecuencias:** + desbloquea al equipo desde el minuto uno. − no sirve para producción: allí se reemplaza por un proveedor de identidad (por ejemplo Cognito), sin cambiar los servicios, que solo leen las cabeceras.

## ADR-009 · Escalado a 50 000 eventos/s

- **Contexto:** en hora pico la flota y los sensores generan más de 50 000 eventos por segundo, con una disponibilidad exigida del 99,95 %.
- **Decisión:** los tópicos de alto volumen se particionan por `vehiculoId`, lo que mantiene el orden por vehículo y reparte la carga. Cada servicio consume con su propio grupo y no guarda estado en memoria, así que escala agregando pods hasta uno por partición. En AWS, MSK con 3 brokers y replicación 3, y EKS con autoescalado en 3 zonas.
- **Consecuencias:** + el sistema escala horizontalmente sin cambiar el código. − el número de particiones se tiene que planificar desde el inicio.
