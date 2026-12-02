import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';
import type { AnaliticaService } from '../services/analitica.service';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.VEHICULO_POSICION,
  KAFKA_TOPICS.BUS_RETRASADO,
  KAFKA_TOPICS.VIAJE_PAGADO,
  KAFKA_TOPICS.BUS_REENRUTADO,
  KAFKA_TOPICS.CONGESTION_PREVISTA,
  KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO,
];

export async function startKafkaConsumers(
  service: AnaliticaService,
): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-analitica',
    'ms-analitica-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (payload, meta) => {
    await service.ingestEvent(meta.topic, payload);
  });

  console.log(
    '[ms-analitica] Kafka consumer subscribed to:',
    SUBSCRIBED_TOPICS.join(', '),
  );
  return consumer;
}
