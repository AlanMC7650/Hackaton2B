import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.BUS_REENRUTADO,
  KAFKA_TOPICS.CONGESTION_PREVISTA,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-notificaciones',
    'ms-notificaciones-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I4 · HU-10): dispatch event to NotificacionesService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-notificaciones] Received event from', meta.topic);
    }
  });

  console.log('[ms-notificaciones] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
