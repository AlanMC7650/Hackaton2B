import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

/**
 * Conteo agregado por zona y ventana horaria con ruido de privacidad diferencial Laplace.
 * No contiene identificadores de usuario ni coordenadas exactas (HU-10 CA-04 / ADR-006).
 */
@Entity({ name: 'conteos_zona_anonimizados' })
@Index('uq_conteos_zona_ventana', ['zona', 'ventanaHora'], { unique: true })
export class ConteoZonaAnonimizado {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  zona: string;

  @Column({ name: 'ventana_hora', type: 'varchar', length: 32 })
  ventanaHora: string;

  @Column({ name: 'conteo_privado', type: 'int', default: 0 })
  conteoPrivado: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 1.0,
    transformer: numericTransformer,
  })
  epsilon: number;

  @Column({ name: 'viajes_agregados', type: 'int', default: 0 })
  viajesAgregados: number;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
