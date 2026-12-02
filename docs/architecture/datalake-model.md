# Modelo de datos del data lake (HU-12 CA-05)

Bucket: `urbanflow-datalake` (MinIO en local, el S3 de la alcaldía en producción).

## Zonas

| Zona | Prefijo | Formato | Contenido |
|---|---|---|---|
| **raw** | `raw/<topico>/anio=YYYY/mes=MM/dia=DD/hora=HH/` | JSON por línea | Eventos de Kafka tal como llegan, inmutables |
| **curated** | `curated/<entidad>/anio=YYYY/mes=MM/dia=DD/hora=HH/` | Parquet (CSV en la demo) | Datos limpios, deduplicados por `eventId` y anonimizados |
| **analytics** | `analytics/<hecho_o_dim>/anio=YYYY/mes=MM/dia=DD/` | Parquet | Tablas de hechos y dimensiones para Athena |

Todas las rutas se particionan por fecha (`anio=/mes=/dia=/hora=`), así Athena solo lee las particiones del rango que consulta.

## Esquema en estrella (zona analytics)

```mermaid
erDiagram
  dim_tiempo {
    int tiempo_sk PK
    date fecha
    int anio
    int mes
    int dia
    int hora
    int dia_semana
    boolean es_hora_pico
    int trimestre
  }
  dim_corredor {
    string corredor_sk PK
    string corredor_id
    string nombre
    string zona
  }
  dim_parada {
    string parada_sk PK
    string parada_id
    string nombre
    string zona
    float lat
    float lng
  }
  dim_linea {
    string linea_sk PK
    string linea_id
    string nombre
    string corredor_id
  }
  dim_modo {
    string modo_sk PK
    string modo
    float co2_gramos_por_km
  }
  dim_zona {
    string zona_sk PK
    string zona
  }

  hecho_posicion_vehiculo {
    int tiempo_sk FK
    string linea_sk FK
    string corredor_sk FK
    string parada_sk FK
    string vehiculo_id
    float velocidad_kmh
    int retraso_seg
    int ocupacion_pct
  }
  hecho_viaje {
    string viaje_id PK
    int tiempo_sk FK
    string corredor_sk FK
    string modo_sk FK
    string zona_sk FK
    decimal monto
    float co2_evitado_g
    int cantidad_modos
  }
  hecho_congestion {
    int tiempo_sk FK
    string corredor_sk FK
    float velocidad_promedio_kmh
    int flujo_vehicular
    float indice_congestion
    boolean prevista
  }
  hecho_reenrutamiento {
    string reenrutamiento_id PK
    int tiempo_sk FK
    string linea_sk FK
    string corredor_sk FK
    string motivo
    int latencia_ms
  }
  hecho_uso_compartido {
    int tiempo_sk FK
    string zona_sk FK
    string modo_sk FK
    string accion
    int cantidad
  }

  dim_tiempo ||--o{ hecho_posicion_vehiculo : ""
  dim_linea ||--o{ hecho_posicion_vehiculo : ""
  dim_corredor ||--o{ hecho_posicion_vehiculo : ""
  dim_parada ||--o{ hecho_posicion_vehiculo : ""
  dim_tiempo ||--o{ hecho_viaje : ""
  dim_corredor ||--o{ hecho_viaje : ""
  dim_modo ||--o{ hecho_viaje : ""
  dim_zona ||--o{ hecho_viaje : ""
  dim_tiempo ||--o{ hecho_congestion : ""
  dim_corredor ||--o{ hecho_congestion : ""
  dim_tiempo ||--o{ hecho_reenrutamiento : ""
  dim_linea ||--o{ hecho_reenrutamiento : ""
  dim_corredor ||--o{ hecho_reenrutamiento : ""
  dim_tiempo ||--o{ hecho_uso_compartido : ""
  dim_zona ||--o{ hecho_uso_compartido : ""
  dim_modo ||--o{ hecho_uso_compartido : ""
```

| Hecho | Grano | Origen |
|---|---|---|
| `hecho_posicion_vehiculo` | vehículo por minuto | `vehiculo.posicion` |
| `hecho_viaje` | un viaje pagado | `viaje.pagado` |
| `hecho_congestion` | corredor por hora | velocidades observadas y `congestion.prevista` |
| `hecho_reenrutamiento` | un re-enrutamiento | `bus.reenrutado` |
| `hecho_uso_compartido` | zona, modo y acción por hora | `vehiculo.compartido.evento` |

## Regla de privacidad

Ningún hecho guarda el id del ciudadano ni coordenadas exactas de personas. Los viajes y el uso compartido se agregan por **zona** (`dim_zona`) y los conteos llevan ruido de Laplace (`privatizeCount` de `@urbanflow/shared`). Solo los vehículos de la flota tienen coordenadas exactas, porque no identifican a nadie.

## Datos de muestra en MinIO

| Objeto | Generado por | Lo usa |
|---|---|---|
| `curated/velocidad_corredor/velocidad_corredor_90d.csv` | `npx tsx scripts/generar-historicos.ts` | ms-congestion (HU-09) |
| `curated/corredores/historico_corredores.csv` | a mano, resumen por hora pico | ms-congestion (respaldo) |
| `raw/corredores/year=2026/historico_corredores.csv` | copia cruda | — |

Columnas de `velocidad_corredor_90d.csv` (5 corredores × 90 días × 24 horas = 10 800 filas):

| Columna | Tipo | Ejemplo |
|---|---|---|
| `fecha` | YYYY-MM-DD | 2026-11-30 |
| `corredor_id` | string | COR-03 |
| `corredor_nombre` | string | Eje Metropolitano Sur |
| `dia_semana` | 0 = domingo … 6 = sábado | 1 |
| `hora` | 0-23 | 18 |
| `velocidad_promedio_kmh` | decimal | 14.2 |
| `flujo_vehicular` | entero, vehículos/hora | 2450 |
| `indice_congestion` | 0-1 | 0.81 |

La predicción de la HU-09 promedia `velocidad_promedio_kmh` por `corredor_id`, `dia_semana` y `hora`, y lo compara con la velocidad actual de `ms-telemetria`.
