import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';
import type { TelemetriaService } from '../services/telemetria.service';

export async function startKafkaConsumers(
  service: TelemetriaService,
): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-telemetria',
    'ms-telemetria-group',
  );

  await consumer.subscribe(
    [KAFKA_TOPICS.VEHICULO_POSICION],
    async (payload) => {
      await service.processPositionEvent(payload as VehiculoPosicionEvent);
    },
  );

  console.log('[ms-telemetria] Kafka consumer subscribed to vehiculo.posicion');
  return consumer;
}
