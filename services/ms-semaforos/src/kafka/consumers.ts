import {
  KAFKA_TOPICS,
  KafkaEventConsumer,
  type BusRetrasadoEvent,
  type EmergenciaDetectadaEvent,
  type KafkaTopic,
  type SemaforoAcuseEvent,
} from '@urbanflow/shared';
import type { SemaforosService } from '../services/semaforos.service';

export const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.BUS_RETRASADO,
  KAFKA_TOPICS.EMERGENCIA_DETECTADA,
  KAFKA_TOPICS.SEMAFORO_ACUSE,
];

export async function startKafkaConsumers(
  service: SemaforosService,
): Promise<KafkaEventConsumer> {
  const consumer = new KafkaEventConsumer(
    'urbanflow-ms-semaforos',
    'ms-semaforos-group',
  );

  await consumer.subscribe(SUBSCRIBED_TOPICS, async (payload, meta) => {
    switch (meta.topic) {
      case KAFKA_TOPICS.EMERGENCIA_DETECTADA:
        await service.handleEmergenciaDetectada(payload as EmergenciaDetectadaEvent);
        break;
      case KAFKA_TOPICS.BUS_RETRASADO:
        await service.handleBusRetrasado(payload as BusRetrasadoEvent);
        break;
      case KAFKA_TOPICS.SEMAFORO_ACUSE:
        await service.handleSemaforoAcuse(payload as SemaforoAcuseEvent);
        break;
      default:
        break;
    }
  });

  console.log('[ms-semaforos] Kafka consumer subscribed to:', SUBSCRIBED_TOPICS.join(', '));
  return consumer;
}
