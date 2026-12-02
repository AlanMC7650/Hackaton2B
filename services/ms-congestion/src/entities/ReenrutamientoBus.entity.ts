import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'reenrutamientos_bus' })
@Index('idx_reenrutamientos_corredor_time', ['corredorOrigenId', 'publicadoEn'])
export class ReenrutamientoBus {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @PrimaryColumn({ name: 'publicado_en', type: 'timestamptz' })
  publicadoEn: Date;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @Column({ name: 'vehiculo_id', type: 'varchar', length: 40 })
  vehiculoId: string;

  @Column({ type: 'varchar', length: 32 })
  linea: string;

  @Column({ name: 'conductor_id', type: 'varchar', length: 64, nullable: true })
  conductorId: string | null;

  @Column({ name: 'corredor_origen_id', type: 'varchar', length: 32 })
  corredorOrigenId: string;

  @Column({ name: 'ruta_original', type: 'jsonb' })
  rutaOriginal: string[];

  @Column({ name: 'ruta_nueva', type: 'jsonb' })
  rutaNueva: string[];

  @Column({ type: 'varchar', length: 240 })
  motivo: string;

  @Column({ name: 'detectado_en', type: 'timestamptz' })
  detectadoEn: Date;

  @Column({ name: 'latencia_ms', type: 'int' })
  latenciaMs: number;

  @Column({ type: 'varchar', length: 64 })
  actor: string;
}
