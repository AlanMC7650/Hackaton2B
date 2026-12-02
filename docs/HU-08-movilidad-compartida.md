# HU-08 (Inciso V · MVP 2) — Gestión de Scooters y Bicicletas Compartidas

**Proyecto:** UrbanFlow Technologies Ltda. — Plataforma Inteligente de Movilidad Urbana  
**Módulo:** Micromovilidad Compartida (`ms-movilidad` + Vista `MovilidadPage`)  
**Requerimiento:** Inciso V (MVP 2) — *Disponibilidad en tiempo real, reservas exclusivas, desbloqueo remoto y reportes de daños*  
**Responsable:** Integrante I4  

---

## 1. Contexto y Alcance Funcional

El microservicio **`ms-movilidad`** gestiona el ciclo de vida operativo de la flota de micromovilidad compartida (scooters eléctricos y bicicletas públicas) integrada a la plataforma multimodal UrbanFlow. Permite a los ciudadanos consultar vehículos disponibles por zona y nivel de batería, bloquear exclusivamente una unidad por 10 minutos, ejecutar el desbloqueo remoto contra el proveedor externo IoT y reportar desperfectos mecánicos para retirar la unidad de circulación de forma inmediata.

### Reglas de Negocio Implementadas
* **Disponibilidad en tiempo real:** Consulta filtrable por tipo (`SCOOTER` / `BICICLETA`), estado (`DISPONIBLE`, `RESERVADO`, `EN_USO`, `DANADO`) y zona geográfica, con liberación automática de reservas expiradas.
* **Reserva exclusiva por 10 minutos:** Bloqueo transaccional a nivel de fila (`pessimistic_write` en PostgreSQL) para evitar condiciones de carrera entre dos ciudadanos y validación de batería mínima ($\ge 15\%$).
* **Desbloqueo remoto IoT:** Comunicación con `ScooterProviderService` (puerto `3009`) para autorización del candado inteligente, emitiendo el código de desbloqueo o registrando fallos de hardware (`FALLO_DESBLOQUEO`).
* **Reporte de daños en tiempo real:** Registro categorizado (`FRENOS`, `BATERIA`, `RUEDA`, `MANILLAR`, `OTRO`) que cambia el estado del vehículo a `DANADO` y lo retira inmediatamente de la oferta disponible.

---

## 2. Arquitectura Técnica y Persistencia

| Componente | Tecnología / Detalle | Propósito |
| :--- | :--- | :--- |
| **Microservicio Backend** | Node.js + Express + TypeScript (`:3006`) | Lógica de dominio, validación con Zod y exposición de API REST |
| **Enrutamiento** | API Gateway (`:3000`) $\rightarrow$ `/api/movilidad/*` | Autenticación JWT (`x-user-id`, `x-user-rol`) y proxy inverso |
| **Persistencia Relacional** | PostgreSQL (`urbanflow_movilidad`) + TypeORM | Entidad `VehiculoCompartido` con bloqueo pesimista en reservas |
| **Event Streaming** | Apache Kafka / Redpanda (`vehiculo.compartido.evento`) | Publicación asíncrona de eventos para analítica y auditoría |
| **Integración Externa** | `ScooterProviderService` (`http://simuladores:3009`) | Simulación de API de proveedores externos (Lime, Bird, EcoBike) |
| **Frontend Web** | React + Vite + TypeScript (`/movilidad`) | Panel interactivo de flota, métricas en vivo y modal de reporte de daños |

---

## 3. Contratos de API REST (`ms-movilidad`)

Todos los endpoints están expuestos a través del API Gateway bajo el prefijo `/api/movilidad`:

| Método | Endpoint | Descripción | Código Éxito | Errores Controlados |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/api/movilidad/status` | Estado del microservicio y resumen KPI de la flota | `200 OK` | `500` |
| `GET` | `/api/movilidad/vehiculos` | Listado de scooters y bicicletas (`?tipo=`, `?estado=`, `?zona=`) | `200 OK` | `400` (Zod) |
| `POST` | `/api/movilidad/vehiculos/:id/reservar` | Reserva exclusiva por 10 minutos con bloqueo de fila | `200 OK` | `404`, `409` (No disponible), `422` (Batería baja) |
| `POST` | `/api/movilidad/vehiculos/:id/desbloquear` | Solicita desbloqueo remoto al proveedor IoT e inicia viaje (`EN_USO`) | `200 OK` | `403` (Otro usuario), `409`, `502` (Fallo IoT) |
| `POST` | `/api/movilidad/vehiculos/:id/finalizar` | Cierra el viaje activo, descuenta batería y libera la unidad | `200 OK` | `404` |
| `POST` | `/api/movilidad/vehiculos/:id/danios` | Registra falla mecánica y retira el vehículo (`DANADO`) | `200 OK` | `400`, `404` |
| `POST` | `/api/movilidad/vehiculos/:id/reparar` | Reincorpora la unidad reparada con 100% de batería | `200 OK` | `404` |

---

## 4. Eventos Publicados en Kafka

**Topic:** `vehiculo.compartido.evento`  
Cada transición de estado publica un evento estructurado (`VehiculoCompartidoEventoEvent`) consumido por `ms-analitica` y `ms-auditoria`:

* **`RESERVADO`:** Emitido al bloquear una unidad por 10 minutos para un `ciudadanoId`.
* **`DESBLOQUEADO`:** Emitido tras la confirmación exitosa del candado IoT del proveedor externo.
* **`FALLO_DESBLOQUEO`:** Emitido cuando el proveedor externo responde con error `503` / timeout.
* **`FINALIZADO`:** Emitido al concluir el recorrido y devolver el vehículo a estado `DISPONIBLE`.
* **`DANIO_REPORTADO`:** Emitido al reportar un desperfecto, alertando a mantenimiento y retirando la unidad.

---

## 5. Tabla de Evidencias y Verificación Funcional

| N° | Caso de Prueba | Acción Ejecutada en UI / API | Resultado Esperado | Evidencia |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Disponibilidad en tiempo real** | Ingresar a `/movilidad` como `CIUDADANO` y consultar flota activa | Carga de KPIs superiores (`5` disponibles, `1` dañado) y tabla con batería, coordenadas GPS, proveedor y tarifas en Bs. | `docs/evidencias/evidencia-01-disponibilidad.png` |
| **2** | **Reserva exclusiva (10 min)** | Presionar **Reservar 10m** sobre la unidad `SCT-LPZ-001` | El estado cambia a `RESERVADO`, se muestra la hora exacta de expiración y se publica el evento en Kafka | `docs/evidencias/evidencia-02-reserva.png` |
| **3** | **Desbloqueo remoto IoT** | Presionar **Desbloquear ahora** sobre la unidad reservada | Validación con el proveedor externo, generación de código PIN de desbloqueo y cambio de estado a `EN_USO` | `docs/evidencias/evidencia-03-desbloqueo.png` |
| **4** | **Reporte de daños en vivo** | Presionar **Reportar daño**, elegir categoría `FRENOS` y confirmar descripción | El vehículo pasa inmediatamente a estado `DANADO` (fuera de servicio) y se emite `DANIO_REPORTADO` en Kafka | `docs/evidencias/evidencia-04-reporte-danio.png` |

---

## 6. Archivos Implementados en los Repositorios

* **Backend (`chuno-backend` / `Hackaton2B`):**
  * `services/ms-movilidad/src/entities/VehiculoCompartido.entity.ts`
  * `services/ms-movilidad/src/config/data-source.ts`
  * `services/ms-movilidad/src/schemas/movilidad.schema.ts`
  * `services/ms-movilidad/src/repositories/movilidad.repository.ts`
  * `services/ms-movilidad/src/services/movilidad.service.ts`
  * `services/ms-movilidad/src/controllers/movilidad.controller.ts`
  * `services/ms-movilidad/src/routes/movilidad.routes.ts`
  * `services/ms-movilidad/src/index.ts`
* **Frontend (`chuno-frontend` / `Hackaton2F`):**
  * `src/features/movilidad/api.ts`
  * `src/features/movilidad/MovilidadPage.tsx`
