import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { VehiculoCompartido } from './VehiculoCompartido.entity';

export type EstadoReserva =
  | 'ACTIVA'
  | 'DESBLOQUEADA'
  | 'EXPIRADA'
  | 'FINALIZADA'
  | 'CANCELADA';

@Entity({ name: 'reservas_vehiculo' })
export class ReservaVehiculo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_reservas_vehiculo_id')
  @Column({ name: 'vehiculo_id', type: 'varchar', length: 32 })
  vehiculoId: string;

  @ManyToOne(() => VehiculoCompartido, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehiculo_id' })
  vehiculo?: VehiculoCompartido;

  @Index('idx_reservas_ciudadano_id')
  @Column({ name: 'ciudadano_id', type: 'varchar', length: 64 })
  ciudadanoId: string;

  @Index('idx_reservas_estado')
  @Column({ type: 'varchar', length: 20, default: 'ACTIVA' })
  estado: EstadoReserva;

  @Column({ name: 'expira_en', type: 'timestamptz' })
  expiraEn: Date;

  @Column({ name: 'desbloqueado_en', type: 'timestamptz', nullable: true })
  desbloqueadoEn: Date | null;

  @Column({ name: 'finalizado_en', type: 'timestamptz', nullable: true })
  finalizadoEn: Date | null;

  @Column({ name: 'codigo_proveedor', type: 'varchar', length: 120, nullable: true })
  codigoProveedor: string | null;

  @Column({ name: 'ultimo_error_desbloqueo', type: 'text', nullable: true })
  ultimoErrorDesbloqueo: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
