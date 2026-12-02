import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity({ name: 'alertas_retraso_emitidas' })
@Unique('uq_alerta_retraso_vehiculo_tramo', ['vehiculoId', 'tramoId'])
export class AlertaRetrasoEmitida {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'vehiculo_id', type: 'varchar', length: 40 })
  vehiculoId: string;

  @Column({ name: 'tramo_id', type: 'varchar', length: 80 })
  tramoId: string;

  @Column({ name: 'linea', type: 'varchar', length: 32 })
  linea: string;

  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ name: 'retraso_minutos', type: 'int' })
  retrasoMinutos: number;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @CreateDateColumn({ name: 'emitido_en', type: 'timestamptz' })
  emitidoEn: Date;
}
