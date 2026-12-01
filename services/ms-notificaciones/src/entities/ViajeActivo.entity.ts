import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type EstadoViaje = 'ACTIVO' | 'FINALIZADO';

@Entity({ name: 'viajes_activos' })
export class ViajeActivo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_viajes_ciudadano_id')
  @Column({ name: 'ciudadano_id', type: 'varchar', length: 64 })
  ciudadanoId: string;

  @Column({ name: 'rol_usuario', type: 'varchar', length: 24, default: 'CIUDADANO' })
  rolUsuario: string;

  @Index('idx_viajes_linea')
  @Column({ type: 'varchar', length: 32 })
  linea: string;

  @Index('idx_viajes_corredor')
  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ name: 'vehiculo_id', type: 'varchar', length: 32, nullable: true })
  vehiculoId: string | null;

  @Column({ name: 'zona_origen', type: 'varchar', length: 64 })
  zonaOrigen: string;

  @Column({ name: 'zona_actual', type: 'varchar', length: 64 })
  zonaActual: string;

  @Index('idx_viajes_estado')
  @Column({ type: 'varchar', length: 16, default: 'ACTIVO' })
  estado: EstadoViaje;

  @Column({ name: 'ubicaciones_eliminadas_count', type: 'int', default: 0 })
  ubicacionesEliminadasCount: number;

  @Column({ name: 'iniciado_en', type: 'timestamptz' })
  iniciadoEn: Date;

  @Column({ name: 'finalizado_en', type: 'timestamptz', nullable: true })
  finalizadoEn: Date | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
