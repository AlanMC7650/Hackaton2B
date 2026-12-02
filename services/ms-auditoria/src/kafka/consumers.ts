import { KAFKA_TOPICS, KafkaEventConsumer } from '@urbanflow/shared';
import type { AuditoriaService } from '../services/auditoria.service';

export const SUBSCRIBED_TOPICS = [KAFKA_TOPICS.BUS_REENRUTADO, KAFKA_TOPICS.TARIFA_CAMBIADA];

export async function startKafkaConsumers(service: AuditoriaService): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer('urbanflow-ms-auditoria', 'ms-auditoria-group');
  await consumer.subscribe(SUBSCRIBED_TOPICS, async (payload, meta) => {
    await service.registrar(meta.topic, payload);
  }, { fromBeginning: true, propagateHandlerErrors: true });
  return consumer;
}
