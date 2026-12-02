import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type BusRetrasadoEvent,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';
import type { CongestionService } from '../services/congestion.service';

export async function startKafkaConsumers(
  service: CongestionService,
): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-congestion',
    'ms-congestion-group',
  );

  await consumer.subscribe(
    [KAFKA_TOPICS.VEHICULO_POSICION, KAFKA_TOPICS.BUS_RETRASADO],
    async (payload, meta) => {
      if (meta.topic === KAFKA_TOPICS.VEHICULO_POSICION) {
        service.recordTelemetryPosition(payload as VehiculoPosicionEvent);
        return;
      }
      if (meta.topic === KAFKA_TOPICS.BUS_RETRASADO) {
        await service.handleBusDelayed(payload as BusRetrasadoEvent);
      }
    },
  );

  console.log(
    '[ms-congestion] Kafka consumer subscribed to vehiculo.posicion, bus.retrasado',
  );
  return consumer;
}
