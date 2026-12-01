# Diagramas C4 — UrbanFlow Technologies Ltda. (HU-12 CA-01)

## Nivel 1: Diagrama de Contexto

```mermaid
flowchart TB
  ciudadano["Ciudadano (3.2M)"]
  conductor["Conductor de Bus (~4.500)"]
  operador["Operador Centro de Control (~200 24/7)"]
  analista["Analista Municipal"]
  auditor["Auditor Ente Regulador"]

  urbanflow["Plataforma UrbanFlow\nMovilidad Urbana en Tiempo Real"]

  gps["Flota GPS (Buses y Metro)"]
  ntcip["Red Semaforos Legacy\n(NTCIP 4G <= 256B)"]
  proveedores["Proveedores Movilidad Compartida\n(Scooters / Bicicletas / Carpooling)"]
  financieras["Entidades Financieras\n(Pago Unificado NFC/QR/App)"]
  datalake["Data Lake Municipal\n(AWS S3 - 10 anios historicos)"]

  ciudadano --> urbanflow
  conductor --> urbanflow
  operador --> urbanflow
  analista --> urbanflow
  auditor --> urbanflow

  gps --> urbanflow
  urbanflow <--> ntcip
  urbanflow <--> proveedores
  urbanflow <--> financieras
  datalake --> urbanflow
```

## Nivel 2: Diagrama de Contenedores

```mermaid
flowchart LR
  spa["SPA React + Vite\n(Hackaton2F)"] --> gw["API Gateway\nJWT + RBAC + Proxy"]

  gw --> msTel["ms-telemetria\nTimescaleDB"]
  gw --> msRut["ms-rutas\nNeo4j"]
  gw --> msPag["ms-pagos\nPostgreSQL"]
  gw --> msAud["ms-auditoria\nPostgreSQL Append-Only"]
  gw --> msSem["ms-semaforos\nPostgreSQL"]
  gw --> msMov["ms-movilidad\nPostgreSQL"]
  gw --> msCon["ms-congestion\nTimescaleDB + S3/MinIO"]
  gw --> msNot["ms-notificaciones\nPostgreSQL + SSE"]
  gw --> msAna["ms-analitica\nTimescaleDB"]

  kafka["Event Streaming Bus\n(Kafka / Redpanda)"]

  msTel <--> kafka
  msPag --> kafka
  kafka --> msAud
  msSem <--> kafka
  msMov --> kafka
  msCon <--> kafka
  kafka --> msNot
  kafka --> msAna
```
