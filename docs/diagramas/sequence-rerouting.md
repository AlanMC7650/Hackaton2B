# Diagrama de secuencia — Re-enrutamiento en menos de 10 s (HU-12 CA-02)

Un bus se retrasa más de 5 minutos. A partir de ese evento ocurren dos ramas en paralelo: la prioridad semafórica y el re-enrutamiento. El re-enrutamiento se reparte después a notificaciones, auditoría y analítica.

![diagram](./sequence-rerouting-1.png)

## Claves del diseño

- **Menos de 10 s:** `ms-congestion` tiene en caché los históricos del data lake, así que el camino crítico es consumir, comparar y publicar. `latenciaMs` viaja en el evento y queda guardada en auditoría y analítica.
- **Paralelismo:** cada consumidor tiene su propio grupo de Kafka, así que semáforos, notificaciones, auditoría y analítica avanzan de forma independiente y un servicio lento no frena a los demás.
- **Idempotencia:** auditoría usa `eventId` para no registrar dos veces un evento reentregado por Kafka.
