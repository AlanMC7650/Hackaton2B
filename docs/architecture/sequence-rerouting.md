# Diagrama de secuencia — Re-enrutamiento en menos de 10 s (HU-12 CA-02)

Un bus se retrasa más de 5 minutos. A partir de ese evento ocurren dos ramas en paralelo: la prioridad semafórica y el re-enrutamiento. El re-enrutamiento se reparte después a notificaciones, auditoría y analítica.

```mermaid
sequenceDiagram
  autonumber
  participant GPS as Simulador GPS
  participant K as Kafka (Redpanda)
  participant TEL as ms-telemetria
  participant CON as ms-congestion
  participant S3 as Data lake (MinIO/S3)
  participant SEM as ms-semaforos
  participant NTCIP as Simulador NTCIP
  participant NOT as ms-notificaciones
  participant AUD as ms-auditoria
  participant ANA as ms-analitica
  participant UI as Frontend (conductor y ciudadanos)

  loop cada 2 s, 25 vehículos
    GPS->>K: vehiculo.posicion
    K->>TEL: posición
    TEL->>TEL: guarda en la hypertable y calcula llegadas
  end

  TEL->>TEL: retraso > 5 min (una vez por tramo)
  TEL->>K: bus.retrasado (detectadoEn = T0)

  par Prioridad semafórica
    K->>SEM: bus.retrasado
    SEM->>SEM: busca semáforos del recorrido próximo<br/>y arma un payload compacto ≤ 256 bytes
    SEM->>K: semaforo.comando
    K->>NTCIP: comando
    NTCIP->>NTCIP: rechaza si > 256 bytes
    NTCIP-->>K: semaforo.acuse (200-800 ms)
    K-->>SEM: acuse, o FALLIDO si no llega en 3 s
  and Re-enrutamiento
    rect rgba(255, 196, 0, 0.15)
      Note over CON,K: Ventana medida: T0 → publicadoEn < 10 000 ms
      K->>CON: bus.retrasado
      CON->>S3: promedio histórico del corredor (en caché)
      CON->>CON: compara con la velocidad actual,<br/>elige un desvío y calcula latenciaMs
      CON->>K: bus.reenrutado (motivo, rutaNueva, latenciaMs)
    end
  end

  par Notificaciones
    K->>NOT: bus.reenrutado
    NOT->>UI: SSE al conductor y a ciudadanos en viaje activo por esa ruta
  and Auditoría
    K->>AUD: bus.reenrutado
    AUD->>AUD: descarta eventId repetido,<br/>hash = SHA-256(hashAnterior + evento), inserta
  and Analítica
    K->>ANA: bus.reenrutado
    ANA->>ANA: actualiza índice de puntualidad
  end
```

## Claves del diseño

- **Menos de 10 s:** `ms-congestion` tiene en caché los históricos del data lake, así que el camino crítico es consumir, comparar y publicar. `latenciaMs` viaja en el evento y queda guardada en auditoría y analítica.
- **Paralelismo:** cada consumidor tiene su propio grupo de Kafka, así que semáforos, notificaciones, auditoría y analítica avanzan de forma independiente y un servicio lento no frena a los demás.
- **Idempotencia:** auditoría usa `eventId` para no registrar dos veces un evento reentregado por Kafka.
