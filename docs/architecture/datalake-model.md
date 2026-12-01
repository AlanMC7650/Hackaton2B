# Modelo de Datos del Data Lake — Analitica Historica (HU-12 CA-05)

## Arquitectura Medallion en S3 (`urbanflow-datalake`)

| Zona | Prefijo S3 | Formato | Proposito |
|---|---|---|---|
| **Raw (Bronze)** | `raw/<dominio>/year=YYYY/month=MM/day=DD/` | JSONL / CSV | Ingesta inmutable desde Kafka Connect (10 anios historicos) |
| **Curated (Silver)** | `curated/<entidad>/year=YYYY/month=MM/` | Apache Parquet | Datos limpios, deduplicados, anonimizados (privacidad diferencial) |
| **Analytics (Gold)** | `analytics/<mart>/year=YYYY/month=MM/` | Apache Parquet / Iceberg | Tablas de hechos y dimensiones para prediccion de congestion y KPIs |

## Modelo Dimensional (Esquema Estrella)

```mermaid
erDiagram
  FACT_TRAFICO_CORREDOR {
    string corredor_sk FK
    int tiempo_sk FK
    string modo_sk FK
    float velocidad_promedio_kmh
    int flujo_vehicular
    float indice_congestion
    float ocupacion_promedio_pct
  }

  FACT_VIAJES_MULTIMODALES {
    string viaje_id PK
    int tiempo_sk FK
    string corredor_sk FK
    string modo_sk FK
    decimal monto_cobrado
    float co2_evitado_gramos
    int duracion_min
  }

  DIM_TIEMPO {
    int tiempo_sk PK
    date fecha
    int dia_semana
    int hora
    boolean es_hora_pico
    int trimestre
  }

  DIM_CORREDOR {
    string corredor_sk PK
    string corredor_id
    string nombre
    string zona
    float longitud_km
  }

  DIM_MODO_TRANSPORTE {
    string modo_sk PK
    string modo
    float factor_co2_por_km
  }

  DIM_TIEMPO ||--o{ FACT_TRAFICO_CORREDOR : "agrupa"
  DIM_CORREDOR ||--o{ FACT_TRAFICO_CORREDOR : "mide"
  DIM_MODO_TRANSPORTE ||--o{ FACT_TRAFICO_CORREDOR : "clasifica"
  DIM_TIEMPO ||--o{ FACT_VIAJES_MULTIMODALES : "registra"
  DIM_CORREDOR ||--o{ FACT_VIAJES_MULTIMODALES : "recorre"
  DIM_MODO_TRANSPORTE ||--o{ FACT_VIAJES_MULTIMODALES : "usa"
```
