import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type BusReenrutadoEvent,
  type CongestionPrevistaEvent,
  type KafkaTopic,
} from '@urbanflow/shared';
import type { NotificacionesService } from '../services/notificaciones.service';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.BUS_REENRUTADO,
  KAFKA_TOPICS.CONGESTION_PREVISTA,
];

export async function startKafkaConsumers(
  service: NotificacionesService,
): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-notificaciones',
    'ms-notificaciones-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (payload, meta) => {
    switch (meta.topic) {
      case KAFKA_TOPICS.BUS_REENRUTADO:
        await service.handleBusReenrutado(payload as BusReenrutadoEvent);
        break;
      case KAFKA_TOPICS.CONGESTION_PREVISTA:
        await service.handleCongestionPrevista(payload as CongestionPrevistaEvent);
        break;
      default:
        break;
    }
  });

  console.log(
    '[ms-notificaciones] Kafka consumer subscribed to:',
    SUBSCRIBED_TOPICS.join(', '),
  );
  return consumer;
}
