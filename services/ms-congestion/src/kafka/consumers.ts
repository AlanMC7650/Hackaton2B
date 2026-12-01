import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.VEHICULO_POSICION,
  KAFKA_TOPICS.BUS_RETRASADO,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-congestion',
    'ms-congestion-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I5 · HU-09): dispatch event to CongestionService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-congestion] Received event from', meta.topic);
    }
  });

  console.log('[ms-congestion] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
