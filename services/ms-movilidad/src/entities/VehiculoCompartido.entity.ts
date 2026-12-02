import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type TipoVehiculoCompartido = 'SCOOTER' | 'BICICLETA';
export type EstadoVehiculoCompartido = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'DANADO';

@Entity({ name: 'vehiculos_compartidos' })
export class VehiculoCompartido {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 20 })
  tipo: TipoVehiculoCompartido;

  @Column({ type: 'varchar', length: 60 })
  proveedor: string;

  @Column({ type: 'varchar', length: 20, default: 'DISPONIBLE' })
  estado: EstadoVehiculoCompartido;

  @Column({ name: 'bateria_porcentaje', type: 'int', default: 100 })
  bateriaPorcentaje: number;

  @Column({ type: 'varchar', length: 120 })
  zona: string;

  @Column({ type: 'double precision', default: -16.5 })
  lat: number;

  @Column({ type: 'double precision', default: -68.13 })
  lng: number;

  @Column({ name: 'tarifa_desbloqueo', type: 'numeric', precision: 10, scale: 2, default: 2.5 })
  tarifaDesbloqueo: number;

  @Column({ name: 'tarifa_por_minuto', type: 'numeric', precision: 10, scale: 2, default: 0.45 })
  tarifaPorMinuto: number;

  @Column({ name: 'reservado_por', type: 'varchar', length: 100, nullable: true })
  reservadoPor: string | null;

  @Column({ name: 'reserva_expira_en', type: 'timestamptz', nullable: true })
  reservaExpiraEn: Date | null;

  @Column({ name: 'reporte_danio', type: 'text', nullable: true })
  reporteDanio: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
