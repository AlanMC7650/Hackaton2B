import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Semaforo } from './Semaforo.entity';

export type PrioridadComando = 'EMERGENCIA' | 'BUS_RETRASADO';
export type AccionComando = 'EXTENDER_VERDE' | 'CAMBIO_INMEDIATO_VERDE';
export type EstadoComando = 'ENVIADO' | 'ACEPTADO' | 'RECHAZADO' | 'FALLIDO';

@Entity({ name: 'comandos_semaforo' })
export class ComandoSemaforo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_comandos_codigo_corto', { unique: true })
  @Column({ name: 'codigo_corto', type: 'varchar', length: 24 })
  codigoCorto: string;

  @Index('idx_comandos_semaforo_id')
  @Column({ name: 'semaforo_id', type: 'varchar', length: 32 })
  semaforoId: string;

  @ManyToOne(() => Semaforo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'semaforo_id' })
  semaforo?: Semaforo;

  @Index('idx_comandos_corredor')
  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ type: 'varchar', length: 24 })
  prioridad: PrioridadComando;

  @Column({ type: 'varchar', length: 32 })
  accion: AccionComando;

  @Column({ name: 'duracion_segundos', type: 'int' })
  duracionSegundos: number;

  @Column({ name: 'origen_tipo', type: 'varchar', length: 32 })
  origenTipo: string;

  @Column({ name: 'origen_evento_id', type: 'varchar', length: 80, nullable: true })
  origenEventoId: string | null;

  @Column({ name: 'payload_compacto', type: 'varchar', length: 256 })
  payloadCompacto: string;

  @Column({ type: 'int' })
  bytes: number;

  @Index('idx_comandos_estado')
  @Column({ type: 'varchar', length: 16, default: 'ENVIADO' })
  estado: EstadoComando;

  @Column({ name: 'motivo_acuse', type: 'text', nullable: true })
  motivoAcuse: string | null;

  @Column({ name: 'bytes_recibidos', type: 'int', nullable: true })
  bytesRecibidos: number | null;

  @Column({ name: 'enviado_en', type: 'timestamptz' })
  enviadoEn: Date;

  @Column({ name: 'acuse_recibido_en', type: 'timestamptz', nullable: true })
  acuseRecibidoEn: Date | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
