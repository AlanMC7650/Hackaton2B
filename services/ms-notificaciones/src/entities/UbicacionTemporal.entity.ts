import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';
import { ViajeActivo } from './ViajeActivo.entity';

/**
 * Almacena ubicaciones exactas UNICAMENTE mientras el viaje esta ACTIVO (HU-10 CA-01).
 * Al finalizar el viaje, todos los registros asociados se eliminan permanentemente (CA-04).
 */
@Entity({ name: 'ubicaciones_temporales' })
export class UbicacionTemporal {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_ubicaciones_viaje_id')
  @Column({ name: 'viaje_id', type: 'uuid' })
  viajeId: string;

  @ManyToOne(() => ViajeActivo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'viaje_id' })
  viaje?: ViajeActivo;

  @Index('idx_ubicaciones_ciudadano_id')
  @Column({ name: 'ciudadano_id', type: 'varchar', length: 64 })
  ciudadanoId: string;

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

  @Column({ type: 'varchar', length: 64 })
  zona: string;

  @CreateDateColumn({ name: 'registrado_en', type: 'timestamptz' })
  registradoEn: Date;
}
