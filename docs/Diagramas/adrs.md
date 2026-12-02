# Architecture Decision Records (ADRs) — UrbanFlow Technologies Ltda.

---

## ADR-001: Arquitectura Orientada a Eventos (EDA) con Apache Kafka / Redpanda

* **Estado:** Aceptado
* **Contexto:** La plataforma debe procesar telemetría GPS de miles de vehículos en tiempo real, detectar retrasos mayores a 5 minutos, activar prioridades semafóricas y ejecutar re-enrutamientos en menos de 10 segundos sin acoplar los microservicios mediante llamadas HTTP síncronas en cadena.
* **Decisión:** Adoptar **Apache Kafka (Redpanda en entornos ligeros)** como bus central de mensajería asíncrona con tópicos especializados por dominio (`vehiculo.posicion`, `bus.retrasado`, `congestion.prevista`, `bus.reenrutado`, `semaforo.comando`, `vehiculo.compartido.evento`, `viaje.pagado`, `tarifa.cambiada`).
* **Consecuencias:**
  * *Positivas:* Desacoplamiento total entre productores y consumidores; fan-out natural hacia `ms-analitica`, `ms-notificaciones` y `ms-auditoria`; tolerancia a picos de tráfico en horas punta.
  * *Negativas:* Requiere gestión de idempotencia en consumidores y monitoreo de lag por grupo de consumo.

---

## ADR-002: Persistencia Políglota por Naturaleza del Dato

* **Estado:** Aceptado
* **Contexto:** UrbanFlow maneja cargas de trabajo heterogéneas: cálculo de rutas sobre redes de transporte interconectadas, series temporales de coordenadas GPS, transacciones ACID de pagos/reservas y archivos históricos masivos.
* **Decisión:** Asignar un motor de almacenamiento especializado por microservicio (Database-per-Service):
  1. **Neo4j** (`ms-rutas`): modelado de paradas, estaciones y transbordos como grafos para algoritmos de camino mínimo multicriterio (tiempo, costo, CO₂).
  2. **TimescaleDB** (`ms-telemetria`): ingesta y consulta eficiente de trazas GPS históricas y ventanas temporales.
  3. **PostgreSQL** (`ms-pagos`, `ms-movilidad`, `ms-semaforos`, `ms-congestion`, `ms-notificaciones`, `ms-auditoria`): integridad transaccional ACID y bloqueos de fila (`pessimistic_write`) para reservas de scooters y saldos de monedero.
  4. **MinIO / AWS S3** (`ms-congestion`): almacenamiento de objetos para los 10 años de datos históricos de corredores viales.
* **Consecuencias:**
  * *Positivas:* Rendimiento óptimo para cada patrón de consulta y aislamiento de fallos entre dominios.
  * *Negativas:* Mayor complejidad operativa en despliegues y necesidad de sincronización eventual vía eventos Kafka.

---

## ADR-003: Control de Concurrencia Pesimista y Fallback Resiliente en `ms-movilidad`

* **Estado:** Aceptado
* **Contexto:** En horas pico, múltiples ciudadanos pueden intentar reservar simultáneamente el mismo scooter o bicicleta disponible (HU-08). Además, el servicio debe seguir operando en demostraciones locales o ante intermitencias de red.
* **Decisión:**
  1. Utilizar transacciones PostgreSQL con bloqueo de escritura a nivel de fila (`SELECT ... FOR UPDATE` / `pessimistic_write` en TypeORM) durante la ventana de reserva exclusiva de 10 minutos, junto con liberación automática de reservas expiradas.
  2. Implementar un repositorio resiliente con respaldo en memoria precargado si la base de datos relacional no está accesible al arranque, evitando indisponibilidad del servicio.
* **Consecuencias:**
  * *Positivas:* Garantiza consistencia estricta (cero dobles reservas) y alta disponibilidad durante pruebas y demos.
  * *Negativas:* Ligera contención en filas individuales bajo alta concurrencia puntual (mitigada porque el bloqueo dura milisegundos).

---

## ADR-004: Empaquetado Binario Compacto (<= 256 Bytes) para Red Semafórica NTCIP

* **Estado:** Aceptado
* **Contexto:** Los controladores semafóricos urbanos se comunican sobre enlaces celulares 4G privados con restricciones estrictas de ancho de banda y latencia crítica ante vehículos de emergencia (`AMBULANCIA`, `BOMBEROS`, `POLICIA`).
* **Decisión:** Serializar los comandos de prioridad semafórica en una trama binaria compacta de cabecera fija (versión, ID de intersección, tipo de prioridad, duración y checksum CRC) garantizando un tamaño máximo de **256 bytes** y validación de acuse de recibo (`ACK`) en menos de 3 segundos.
* **Consecuencias:**
  * *Positivas:* Transmisión determinista y ultra-ligera sobre redes móviles congestionadas.
  * *Negativas:* Requiere codificadores/decodificadores binarios explícitos en `ms-semaforos` y en los controladores de campo.

---

## ADR-005: API Gateway Centralizado con Autenticación JWT y Propagación de Contexto

* **Estado:** Aceptado
* **Contexto:** La plataforma atiende 4 perfiles distintos (`CIUDADANO`, `CONDUCTOR`, `OPERADOR`, `ANALISTA`) a través de 9 microservicios independientes.
* **Decisión:** Centralizar la verificación de tokens JWT y control de acceso basado en roles (RBAC) en `api-gateway` (`:3000`), propagando la identidad autenticada hacia los microservicios internos mediante cabeceras normalizadas (`x-user-id`, `x-user-rol`).
* **Consecuencias:**
  * *Positivas:* Elimina duplicación de lógica criptográfica en cada microservicio y simplifica la auditoría de acciones por usuario.
  * *Negativas:* La red interna entre el Gateway y los microservicios debe permanecer aislada en una VPC/red privada de contenedores para evitar suplantación de cabeceras.
