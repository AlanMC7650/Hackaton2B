import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ViajeActivo } from './ViajeActivo.entity';

export type TipoNotificacion = 'BUS_REENRUTADO' | 'CONGESTION_PREVISTA' | 'SISTEMA';
export type SeveridadNotificacion = 'INFO' | 'MEDIA' | 'ALTA' | 'CRITICA';

@Entity({ name: 'notificaciones' })
export class Notificacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_notificaciones_viaje_id')
  @Column({ name: 'viaje_id', type: 'uuid', nullable: true })
  viajeId: string | null;

  @ManyToOne(() => ViajeActivo, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'viaje_id' })
  viaje?: ViajeActivo | null;

  @Index('idx_notificaciones_destinatario')
  @Column({ name: 'destinatario_id', type: 'varchar', length: 64 })
  destinatarioId: string;

  @Column({ type: 'varchar', length: 32 })
  tipo: TipoNotificacion;

  @Column({ type: 'varchar', length: 16, default: 'MEDIA' })
  severidad: SeveridadNotificacion;

  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  linea: string | null;

  @Column({ type: 'varchar', length: 180 })
  titulo: string;

  @Column({ type: 'text' })
  mensaje: string;

  @Column({ name: 'alternativa_sugerida', type: 'text', nullable: true })
  alternativaSugerida: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @Column({ type: 'boolean', default: false })
  leida: boolean;

  @Column({ name: 'evento_origen_id', type: 'varchar', length: 80, nullable: true })
  eventoOrigenId: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
