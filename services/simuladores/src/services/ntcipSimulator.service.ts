import crypto from 'node:crypto';
import {
  getUtf8ByteLength,
  KAFKA_TOPICS,
  NTCIP_MAX_BYTES,
  type KafkaEventConsumer,
  type KafkaEventProducer,
  type SemaforoAcuseEvent,
} from '@urbanflow/shared';

export class NtcipSimulatorService {
  private readonly recentAcks: SemaforoAcuseEvent[] = [];

  constructor(
    private readonly consumer: KafkaEventConsumer,
    private readonly producer: KafkaEventProducer,
  ) {}

  getRecentAcks(): SemaforoAcuseEvent[] {
    return this.recentAcks;
  }

  async start(): Promise<void> {
    await this.consumer.subscribe([KAFKA_TOPICS.SEMAFORO_COMANDO], async (comando) => {
      const actualBytes = getUtf8ByteLength(comando.payloadCompacto);
      const valid = actualBytes <= NTCIP_MAX_BYTES;

      const acuse: SemaforoAcuseEvent = {
        eventId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        source: 'simulador-ntcip',
        comandoId: comando.comandoId,
        semaforoId: comando.semaforoId,
        estado: valid ? 'ACEPTADO' : 'RECHAZADO',
        motivo: valid
          ? 'OK NTCIP 4G'
          : `Mensaje rechazado: ${actualBytes} bytes excede limite de ${NTCIP_MAX_BYTES} bytes`,
        bytesRecibidos: actualBytes,
        recibidoEn: new Date().toISOString(),
      };

      this.recentAcks.unshift(acuse);
      if (this.recentAcks.length > 50) this.recentAcks.pop();

      await this.producer.publish(KAFKA_TOPICS.SEMAFORO_ACUSE, comando.semaforoId, acuse);
    });
  }
}
