# Diagrama de Secuencia — Flujo de Re-enrutamiento (< 10 s) (HU-12 CA-02)

```mermaid
sequenceDiagram
  autonumber
  participant GPS as Simulador GPS
  participant K as Kafka (Redpanda)
  participant TEL as ms-telemetria
  participant CON as ms-congestion
  participant S3 as Data Lake (MinIO/S3)
  participant SEM as ms-semaforos
  participant NTCIP as Simulador NTCIP (<=256B)
  participant NOT as ms-notificaciones
  participant AUD as ms-auditoria
  participant UI as Frontend (Operador / Conductor / Ciudadano)

  GPS->>K: vehiculo.posicion (cada 2s)
  K->>TEL: Consume posicion -> Hypertable TimescaleDB
  TEL->>TEL: Detecta retraso > 5 min (1 vez por tramo)
  TEL->>K: Publica bus.retrasado (detectadoEn)

  par Prioridad Semaforica
    K->>SEM: Consume bus.retrasado
    SEM->>K: semaforo.comando (payload compacto <= 256 bytes)
    K->>NTCIP: Valida <= 256 bytes
    NTCIP->>K: semaforo.acuse (ACEPTADO / RECHAZADO < 3s)
    K->>SEM: Persiste acuse
  and Prediccion y Re-enrutamiento (< 10s)
    K->>CON: Consume bus.retrasado + ventana velocidad real
    CON->>S3: Consulta historico de corredor (cache en memoria)
    CON->>CON: Calcula desvio y mide latenciaMs < 10000ms
    CON->>K: Publica bus.reenrutado (rutaNueva, motivo, latenciaMs)
  end

  par Fan-out de bus.reenrutado
    K->>NOT: Consume bus.reenrutado
    NOT->>UI: SSE en vivo -> Conductor del bus y Ciudadanos en viaje activo
  and Trazabilidad Regulatoria
    K->>AUD: Consume bus.reenrutado (idempotente por eventId)
    AUD->>AUD: Calcula SHA-256(prevHash + payload) e inserta append-only
  end
```
