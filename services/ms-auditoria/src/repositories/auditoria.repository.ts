import { createHash } from 'node:crypto';
import { AppDataSource } from '../config/data-source';
import type { RegistroAuditoria } from '../entities/RegistroAuditoria.entity';
import type { FiltrosAuditoria } from '../schemas/auditoria.schema';

export const GENESIS_HASH = '0'.repeat(64);
type DatosEvento = Omit<RegistroAuditoria, 'secuencia' | 'hash' | 'hash_anterior'>;

function canon(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canon).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map((key) => JSON.stringify(key) + ':' + canon(record[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function hashEvento(event: DatosEvento, anterior: string) {
  const { evento_id, tipo, fecha, origen, actor, evento } = event;
  const body = [evento_id, tipo, fecha.toISOString(), origen, actor, evento, anterior];
  return createHash('sha256').update(canon(body)).digest('hex');
}

export class AuditoriaRepository {
  async insertar(event: DatosEvento) {
    await AppDataSource.transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(60503)');
      const existe = await db.query('SELECT 1 FROM registros_auditoria WHERE evento_id=$1', [event.evento_id]);
      if (existe.length) return;
      const [previo] = await db.query('SELECT hash FROM registros_auditoria ORDER BY secuencia DESC LIMIT 1');
      const anterior = previo?.hash ?? GENESIS_HASH;
      await db.query(`
        INSERT INTO registros_auditoria(evento_id,tipo,fecha,origen,actor,evento,hash_anterior,hash)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `, [
        event.evento_id, event.tipo, event.fecha, event.origen, event.actor,
        JSON.stringify(event.evento), anterior, hashEvento(event, anterior),
      ]);
    });
  }

  async buscar(filtros: FiltrosAuditoria, exportar = false): Promise<RegistroAuditoria[]> {
    const { tipo, desde, hasta, trimestre, limit } = filtros;
    let inicio: string | null = null;
    let fin: string | null = null;
    if (trimestre) {
      const year = Number(trimestre.slice(0, 4));
      const month = (Number(trimestre.at(-1)) - 1) * 3;
      const date = new Date('2000-01-01T00:00:00Z');
      date.setUTCFullYear(year, month, 1);
      inicio = date.toISOString();
      date.setUTCMonth(date.getUTCMonth() + 3);
      fin = date.toISOString();
    }
    return AppDataSource.query(`
      SELECT * FROM registros_auditoria
      WHERE ($1::text IS NULL OR tipo=$1)
        AND ($2::date IS NULL OR fecha >= ($2::date::timestamp AT TIME ZONE 'UTC'))
        AND ($3::date IS NULL OR fecha < (($3::date + 1)::timestamp AT TIME ZONE 'UTC'))
        AND ($4::timestamptz IS NULL OR fecha >= $4)
        AND ($5::timestamptz IS NULL OR fecha < $5)
      ORDER BY fecha DESC, secuencia DESC LIMIT $6
    `, [tipo ?? null, desde ?? null, hasta ?? null, inicio, fin, exportar ? 10001 : limit ?? 50]);
  }

  async verificar() {
    return AppDataSource.transaction('REPEATABLE READ', async (db) => {
      let secuencia = '0';
      let anterior = GENESIS_HASH;
      let comprobados = 0;
      for (;;) {
        const rows: RegistroAuditoria[] = await db.query(
          'SELECT * FROM registros_auditoria WHERE secuencia > $1 ORDER BY secuencia LIMIT 500',
          [secuencia],
        );
        for (const row of rows) {
          if (row.hash_anterior !== anterior || hashEvento(row, anterior) !== row.hash) {
            return { valida: false, comprobados, rupturaEn: row.secuencia };
          }
          anterior = row.hash;
          secuencia = row.secuencia;
          comprobados += 1;
        }
        if (rows.length < 500) return { valida: true, comprobados, rupturaEn: null };
      }
    });
  }
}
