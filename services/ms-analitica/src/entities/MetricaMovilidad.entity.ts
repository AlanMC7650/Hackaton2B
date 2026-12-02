import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

@Entity({ name: 'metricas_movilidad' })
@Index('idx_metricas_tipo_time', ['tipoEvento', 'registradoEn'])
@Index('idx_metricas_corredor_time', ['corredorId', 'registradoEn'])
export class MetricaMovilidad {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @PrimaryColumn({ name: 'registrado_en', type: 'timestamptz' })
  registradoEn: Date;

  @Column({ name: 'tipo_evento', type: 'varchar', length: 48 })
  tipoEvento: string;

  @Column({ name: 'corredor_id', type: 'varchar', length: 32, default: 'GENERAL' })
  corredorId: string;

  @Column({ name: 'vehiculo_id', type: 'varchar', length: 40, nullable: true })
  vehiculoId: string | null;

  @Column({
    name: 'velocidad_kmh',
    type: 'numeric',
    precision: 6,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  velocidadKmh: number | null;

  @Column({
    name: 'ocupacion_porcentaje',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  ocupacionPorcentaje: number | null;

  @Column({ type: 'boolean', nullable: true })
  puntual: boolean | null;

  @Column({
    name: 'co2_evitado_gramos',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  co2EvitadoGramos: number;

  @Column({
    name: 'monto_viaje',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  montoViaje: number;

  @Column({
    name: 'indice_congestion',
    type: 'numeric',
    precision: 5,
    scale: 3,
    nullable: true,
    transformer: numericTransformer,
  })
  indiceCongestion: number | null;
}
