import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

@Entity({ name: 'posiciones_vehiculo' })
@Index('idx_posiciones_vehiculo_id_time', ['vehiculoId', 'registradoEn'])
@Index('idx_posiciones_parada_time', ['proximaParadaId', 'registradoEn'])
export class PosicionVehiculo {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  // TimescaleDB hypertable partition column MUST be part of the primary key
  @PrimaryColumn({ name: 'registrado_en', type: 'timestamptz' })
  registradoEn: Date;

  @Column({ name: 'vehiculo_id', type: 'varchar', length: 40 })
  vehiculoId: string;

  @Column({ type: 'varchar', length: 16 })
  tipo: 'BUS' | 'METRO';

  @Column({ type: 'varchar', length: 32 })
  linea: string;

  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ name: 'conductor_id', type: 'varchar', length: 64, nullable: true })
  conductorId: string | null;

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

  @Column({
    name: 'velocidad_kmh',
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  velocidadKmh: number;

  @Column({ name: 'proxima_parada_id', type: 'varchar', length: 32 })
  proximaParadaId: string;

  @Column({
    name: 'distancia_proxima_parada_m',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  distanciaProximaParadaM: number;

  @Column({ name: 'retraso_segundos', type: 'int', default: 0 })
  retrasoSegundos: number;

  @Column({ name: 'ocupacion_porcentaje', type: 'int', default: 0 })
  ocupacionPorcentaje: number;
}
