import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { VehiculoCompartido } from './VehiculoCompartido.entity';

export type TipoDanio =
  | 'FRENOS'
  | 'BATERIA'
  | 'RUEDA'
  | 'CANDADO_IOT'
  | 'ESTRUCTURA'
  | 'OTRO';
export type SeveridadDanio = 'BAJA' | 'MEDIA' | 'ALTA';

@Entity({ name: 'reportes_danio' })
export class ReporteDanio {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_reportes_vehiculo_id')
  @Column({ name: 'vehiculo_id', type: 'varchar', length: 32 })
  vehiculoId: string;

  @ManyToOne(() => VehiculoCompartido, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehiculo_id' })
  vehiculo?: VehiculoCompartido;

  @Column({ name: 'ciudadano_id', type: 'varchar', length: 64 })
  ciudadanoId: string;

  @Column({ name: 'tipo_danio', type: 'varchar', length: 24 })
  tipoDanio: TipoDanio;

  @Column({ type: 'varchar', length: 16, default: 'MEDIA' })
  severidad: SeveridadDanio;

  @Column({ type: 'text' })
  descripcion: string;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
