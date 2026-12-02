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

![diagram](./datalake-model-1.png)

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
