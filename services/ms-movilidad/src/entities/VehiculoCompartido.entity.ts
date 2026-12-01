import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

export type TipoVehiculoCompartido = 'SCOOTER' | 'BICICLETA';
export type EstadoVehiculoCompartido = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'DANADO';

@Entity({ name: 'vehiculos_compartidos' })
export class VehiculoCompartido {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Index('idx_vehiculos_tipo')
  @Column({ type: 'varchar', length: 16 })
  tipo: TipoVehiculoCompartido;

  @Column({ type: 'varchar', length: 64 })
  proveedor: string;

  @Index('idx_vehiculos_zona')
  @Column({ type: 'varchar', length: 64 })
  zona: string;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 6,
    transformer: numericTransformer,
  })
  lat: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 6,
    transformer: numericTransformer,
  })
  lng: number;

  @Column({ name: 'bateria_porcentaje', type: 'int' })
  bateriaPorcentaje: number;

  @Column({
    name: 'tarifa_minuto',
    type: 'numeric',
    precision: 8,
    scale: 2,
    default: 0.8,
    transformer: numericTransformer,
  })
  tarifaMinuto: number;

  @Index('idx_vehiculos_estado')
  @Column({ type: 'varchar', length: 20, default: 'DISPONIBLE' })
  estado: EstadoVehiculoCompartido;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
