import { ConflictError, type KafkaEventMap, type KafkaTopic } from '@urbanflow/shared';
import type { EntityManager } from 'typeorm';
import { Monedero } from '../entities/Monedero.entity';
import { AppDataSource } from '../config/data-source';
import type { ModoTarifa } from '../schemas/pagos.schema';

export interface Tarifa {
  id: string;
  modo: ModoTarifa;
  version: number;
  centavos: number;
  vigente_desde: Date;
  cambiado_por: string;
  motivo: string | null;
}
type Tipo = 'RECARGA' | 'VIAJE';
interface Movimiento {
  id: string;
  ciudadano: string;
  tipo: Tipo;
  centavos: number;
  saldo: number;
  solicitud: unknown;
}

export class PagosRepository {
  transaction<T>(work: (db: EntityManager) => Promise<T>) {
    return AppDataSource.transaction(work);
  }

  async lockWallet(db: EntityManager, ciudadano: string): Promise<number> {
    await db.query('INSERT INTO monederos(referencia) VALUES ($1) ON CONFLICT DO NOTHING', [ciudadano]);
    const wallet = await db.getRepository(Monedero).findOneOrFail({
      where: { referencia: ciudadano }, lock: { mode: 'pessimistic_write' },
    });
    await db.query(`
      INSERT INTO medios_pago(ciudadano, medio) VALUES ($1,'APP'),($1,'NFC'),($1,'QR')
      ON CONFLICT DO NOTHING
    `, [ciudadano]);
    return wallet.saldo;
  }

  async wallet(ciudadano: string) {
    return this.transaction(async (db) => {
      const saldo = await this.lockWallet(db, ciudadano);
      const medios = await db.query('SELECT medio FROM medios_pago WHERE ciudadano=$1 ORDER BY medio', [ciudadano]);
      const movimientos = await db.query(`
        SELECT id, tipo, centavos, saldo, creado_en FROM movimientos
        WHERE ciudadano=$1 ORDER BY creado_en DESC, id DESC LIMIT 50
      `, [ciudadano]);
      return { saldo, medios: medios.map((entry: { medio: string }) => entry.medio), movimientos };
    });
  }

  async prior(db: EntityManager, id: string, ciudadano: string, tipo: Tipo, solicitud: unknown) {
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 5))', [id]);
    const [prior]: Movimiento[] = await db.query('SELECT * FROM movimientos WHERE id=$1', [id]);
    if (!prior) return undefined;
    if (prior.ciudadano !== ciudadano || prior.tipo !== tipo) {
      throw new ConflictError('El identificador de operación ya se utilizó');
    }
    const [same] = await db.query(
      'SELECT solicitud = $2::jsonb AS coincide FROM movimientos WHERE id=$1',
      [id, JSON.stringify(solicitud)],
    );
    if (!same.coincide) throw new ConflictError('El identificador corresponde a una solicitud diferente');
    return { id: prior.id, centavos: prior.centavos, saldo: prior.saldo };
  }

  async movimiento(db: EntityManager, data: Movimiento) {
    const { id, ciudadano, tipo, centavos, saldo, solicitud } = data;
    await db.query('UPDATE monederos SET saldo=$2 WHERE referencia=$1', [ciudadano, saldo]);
    await db.query(`
      INSERT INTO movimientos(id,ciudadano,tipo,centavos,saldo,solicitud)
      VALUES ($1,$2,$3,$4,$5,$6)
    `, [id, ciudadano, tipo, centavos, saldo, JSON.stringify(solicitud)]);
    return { id, centavos, saldo };
  }

  async tarifas(db = AppDataSource.manager): Promise<Tarifa[]> {
    return db.query(`
      SELECT DISTINCT ON (modo) * FROM tarifas WHERE vigente_desde <= now()
      ORDER BY modo, vigente_desde DESC, version DESC
    `);
  }

  async historial(): Promise<Tarifa[]> {
    return AppDataSource.query('SELECT * FROM tarifas ORDER BY vigente_desde DESC, modo, version DESC LIMIT 100');
  }

  async encolar<T extends KafkaTopic>(db: EntityManager, topico: T, clave: string, evento: KafkaEventMap[T]) {
    await db.query('INSERT INTO pagos_outbox(topico,clave,evento) VALUES ($1,$2,$3)', [
      topico, clave, JSON.stringify(evento),
    ]);
  }
}
