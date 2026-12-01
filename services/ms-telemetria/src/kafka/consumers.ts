import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.VEHICULO_POSICION,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-telemetria',
    'ms-telemetria-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I2 · HU-03): dispatch event to TelemetriaService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-telemetria] Received event from', meta.topic);
    }
  });

  console.log('[ms-telemetria] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
