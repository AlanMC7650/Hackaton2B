import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

export type FaseSemaforo = 'VERDE' | 'AMARILLO' | 'ROJO';
export type ModoPrioridadSemaforo = 'NORMAL' | 'BUS_RETRASADO' | 'EMERGENCIA';

@Entity({ name: 'semaforos' })
export class Semaforo {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 120 })
  nombre: string;

  @Index('idx_semaforos_corredor')
  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Index('idx_semaforos_parada')
  @Column({ name: 'parada_id', type: 'varchar', length: 32, nullable: true })
  paradaId: string | null;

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

  @Column({ name: 'fase_actual', type: 'varchar', length: 16, default: 'ROJO' })
  faseActual: FaseSemaforo;

  @Column({ name: 'modo_prioridad', type: 'varchar', length: 24, default: 'NORMAL' })
  modoPrioridad: ModoPrioridadSemaforo;

  @Column({ name: 'prioridad_hasta', type: 'timestamptz', nullable: true })
  prioridadHasta: Date | null;

  @Column({ name: 'ultimo_comando_id', type: 'uuid', nullable: true })
  ultimoComandoId: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
