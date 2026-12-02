import { BadRequestError } from '@urbanflow/shared';
import type { AuditoriaRepository } from '../repositories/auditoria.repository';
import { reenrutadoSchema, tarifaEventoSchema, type FiltrosAuditoria, type TipoAuditoria } from '../schemas/auditoria.schema';

function csvCell(value: string) {
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export class AuditoriaService {
  constructor(private readonly repo: AuditoriaRepository) {}

  async getOverview() {
    return { service: 'ms-auditoria', hu: 'HU-06', owner: 'I3', status: 'ok', ready: true };
  }

  async registrar(tipo: TipoAuditoria, payload: unknown) {
    const result = tipo === 'bus.reenrutado' ? reenrutadoSchema.safeParse(payload) : tarifaEventoSchema.safeParse(payload);
    if (!result.success) {
      console.warn('[ms-auditoria] Evento con formato inválido ignorado:', tipo);
      return;
    }
    const evento = result.data;
    const actor = tipo === 'bus.reenrutado' ? evento.actor : evento.cambiadoPor;
    await this.repo.insertar({
      evento_id: evento.eventId, tipo, fecha: new Date(evento.timestamp), origen: evento.source,
      actor: String(actor), evento,
    });
  }

  buscar(filtros: FiltrosAuditoria) { return this.repo.buscar(filtros); }
  verificar() { return this.repo.verificar(); }

  async exportar(filtros: FiltrosAuditoria) {
    const rows = await this.repo.buscar(filtros, true);
    if (rows.length > 10000) throw new BadRequestError('Limita el intervalo para exportar como máximo 10000 eventos');
    const lines = rows.map((row) => [
      row.secuencia, row.evento_id, row.tipo, row.fecha.toISOString(), row.origen,
      row.actor, JSON.stringify(row.evento), row.hash_anterior, row.hash,
    ].map(csvCell).join(','));
    return ['secuencia,evento_id,tipo,fecha,origen,actor,evento,hash_anterior,hash', ...lines].join('\r\n') + '\r\n';
  }
}
