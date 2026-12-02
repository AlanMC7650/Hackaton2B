import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '@urbanflow/shared';

@Entity({ name: 'predicciones_congestion' })
@Index('idx_predicciones_corredor_time', ['corredorId', 'calculadoEn'])
export class PrediccionCongestion {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @PrimaryColumn({ name: 'calculado_en', type: 'timestamptz' })
  calculadoEn: Date;

  @Column({ name: 'corredor_id', type: 'varchar', length: 32 })
  corredorId: string;

  @Column({ name: 'corredor_nombre', type: 'varchar', length: 120 })
  corredorNombre: string;

  @Column({ name: 'horizonte_minutos', type: 'int', default: 30 })
  horizonteMinutos: number;

  @Column({
    name: 'indice_congestion_previsto',
    type: 'numeric',
    precision: 5,
    scale: 3,
    transformer: numericTransformer,
  })
  indiceCongestionPrevisto: number;

  @Column({
    name: 'velocidad_actual_kmh',
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  velocidadActualKmh: number;

  @Column({
    name: 'velocidad_historica_kmh',
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  velocidadHistoricaKmh: number;

  @Column({ type: 'varchar', length: 16 })
  severidad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';

  @Column({ name: 'alerta_publicada', type: 'boolean', default: false })
  alertaPublicada: boolean;
}
