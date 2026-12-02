import { KafkaEventProducer, KAFKA_TOPICS, type TarifaCambiadaEvent, type ViajePagadoEvent } from '@urbanflow/shared';
import { AppDataSource } from '../config/data-source';

type Pending =
  | { id: string; clave: string; topico: typeof KAFKA_TOPICS.TARIFA_CAMBIADA; evento: TarifaCambiadaEvent }
  | { id: string; clave: string; topico: typeof KAFKA_TOPICS.VIAJE_PAGADO; evento: ViajePagadoEvent };

export function iniciarPublicador() {
  const producer = new KafkaEventProducer('urbanflow-ms-pagos');
  async function drain() {
    try {
      for (let i = 0; i < 50; i += 1) {
        const sent = await AppDataSource.transaction(async (db) => {
          const [pending]: Pending[] = await db.query(
            'SELECT * FROM pagos_outbox ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED',
          );
          if (!pending) return false;
          if (pending.topico === KAFKA_TOPICS.TARIFA_CAMBIADA) {
            await producer.publish(pending.topico, pending.clave, pending.evento);
          } else {
            await producer.publish(pending.topico, pending.clave, pending.evento);
          }
          await db.query('DELETE FROM pagos_outbox WHERE id=$1', [pending.id]);
          return true;
        });
        if (!sent) break;
      }
    } catch (error) {
      console.error('[ms-pagos] Evento pendiente de reintento:', error);
    } finally {
      setTimeout(() => void drain(), 1000).unref();
    }
  }
  void drain();
}
