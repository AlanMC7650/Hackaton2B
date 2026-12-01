import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.BUS_REENRUTADO,
  KAFKA_TOPICS.TARIFA_CAMBIADA,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-auditoria',
    'ms-auditoria-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I3 · HU-06): dispatch event to AuditoriaService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-auditoria] Received event from', meta.topic);
    }
  });

  console.log('[ms-auditoria] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
