import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type KafkaTopic,
} from '@urbanflow/shared';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.VEHICULO_POSICION,
  KAFKA_TOPICS.BUS_RETRASADO,
  KAFKA_TOPICS.VIAJE_PAGADO,
  KAFKA_TOPICS.BUS_REENRUTADO,
  KAFKA_TOPICS.CONGESTION_PREVISTA,
  KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO,
];

export async function startKafkaConsumers(): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-analitica',
    'ms-analitica-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (_payload, meta) => {
    // TODO (I5 · HU-11): dispatch event to AnaliticaService
    if (process.env.DEBUG_KAFKA === 'true') {
      console.log('[ms-analitica] Received event from', meta.topic);
    }
  });

  console.log('[ms-analitica] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
