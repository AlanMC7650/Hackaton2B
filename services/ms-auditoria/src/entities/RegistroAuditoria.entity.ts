export interface RegistroAuditoria {
  secuencia: string;
  evento_id: string;
  tipo: 'bus.reenrutado' | 'tarifa.cambiada';
  fecha: Date;
  origen: string;
  actor: string;
  evento: Record<string, unknown>;
  hash_anterior: string;
  hash: string;
}
