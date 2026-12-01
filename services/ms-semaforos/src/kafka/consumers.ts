import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.BUS_RETRASADO,
  KAFKA_TOPICS.EMERGENCIA_DETECTADA,
  KAFKA_TOPICS.SEMAFORO_ACUSE,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-semaforos',
    'ms-semaforos-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I4 · HU-07): dispatch event to SemaforosService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-semaforos] Received event from', meta.topic);
    }
  });

  console.log('[ms-semaforos] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
