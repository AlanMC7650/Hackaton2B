# Diagramas C4 — UrbanFlow (HU-12 CA-01)

## Nivel 1: Contexto

Quién usa UrbanFlow y con qué sistemas externos se integra.

```mermaid
flowchart TB
  ciudadano["👤 Ciudadano<br/>Planifica, paga y recibe avisos de su viaje"]
  conductor["👤 Conductor de bus<br/>Recibe desvíos de su vehículo"]
  operador["👤 Operador del centro de control<br/>Semáforos, congestión y re-enrutamientos"]
  analista["👤 Analista de la alcaldía<br/>KPIs de movilidad y emisiones"]
  auditor["👤 Auditor del ente regulador<br/>Trazabilidad trimestral"]

  urbanflow["<b>UrbanFlow</b><br/>Plataforma inteligente de movilidad urbana<br/>(microservicios + Kafka)"]

  gps["Flota GPS<br/>buses y metro"]
  ntcip["Red de semáforos legacy<br/>NTCIP sobre 4G privada, ≤ 256 bytes"]
  proveedores["Proveedores de movilidad compartida<br/>scooters y bicicletas"]
  financieras["Entidades financieras<br/>NFC, QR y app"]
  datalake["Data lake de la alcaldía<br/>AWS S3, 10 años de históricos"]

  ciudadano -- "rutas, pagos, viajes activos" --> urbanflow
  conductor -- "desvíos en vivo" --> urbanflow
  operador -- "monitorea y controla" --> urbanflow
  analista -- "consulta KPIs" --> urbanflow
  auditor -- "verifica registros" --> urbanflow

  gps -- "posición cada 2 s" --> urbanflow
  urbanflow -- "comandos de prioridad / acuses" --> ntcip
  urbanflow -- "desbloqueo remoto" --> proveedores
  urbanflow -- "cobros y recargas" --> financieras
  datalake -- "históricos por corredor" --> urbanflow
```

## Nivel 2: Contenedores

Cada microservicio tiene su propia base, elegida según el tipo de dato, y se comunica con los demás solo por Kafka.

```mermaid
flowchart LR
  spa["SPA React + Vite<br/>Hackaton2F"] -- "HTTPS + JWT" --> gw["API Gateway :3000<br/>JWT, roles, proxy, SSE"]

  subgraph servicios["Microservicios Node.js + TypeScript"]
    tel["ms-telemetria :3001"]
    rut["ms-rutas :3002"]
    pag["ms-pagos :3003"]
    aud["ms-auditoria :3004"]
    sem["ms-semaforos :3005"]
    mov["ms-movilidad :3006"]
    con["ms-congestion :3007"]
    noti["ms-notificaciones :3008"]
    ana["ms-analitica :3009"]
  end

  sim["simuladores :3010<br/>GPS, NTCIP, proveedores"]

  gw --> tel & rut & pag & aud & sem & mov & con & noti & ana & sim

  kafka[["Kafka (Redpanda)<br/>vehiculo.posicion · bus.retrasado · emergencia.detectada<br/>semaforo.comando · semaforo.acuse · congestion.prevista<br/>bus.reenrutado · tarifa.cambiada · viaje.pagado<br/>vehiculo.compartido.evento"]]

  sim -- "vehiculo.posicion, emergencia.detectada, semaforo.acuse" --> kafka
  kafka -- "semaforo.comando" --> sim
  tel <--> kafka
  sem <--> kafka
  con <--> kafka
  pag --> kafka
  mov --> kafka
  kafka --> aud & noti & ana

  tsTel[("TimescaleDB<br/>telemetria")]
  neo[("Neo4j<br/>grafo de rutas")]
  pgPag[("PostgreSQL<br/>pagos")]
  pgAud[("PostgreSQL<br/>auditoria, solo inserción")]
  pgSem[("PostgreSQL<br/>semaforos")]
  pgMov[("PostgreSQL<br/>movilidad")]
  tsCon[("TimescaleDB<br/>congestion")]
  pgNot[("PostgreSQL<br/>notificaciones")]
  tsAna[("TimescaleDB<br/>analitica")]
  s3[("MinIO / S3<br/>data lake")]

  tel --- tsTel
  rut --- neo
  pag --- pgPag
  aud --- pgAud
  sem --- pgSem
  mov --- pgMov
  con --- tsCon
  con -- "lee históricos" --- s3
  noti --- pgNot
  ana --- tsAna
  mov -. "HTTP desbloqueo" .-> sim
```
