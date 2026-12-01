import type { KAFKA_TOPICS } from './topics';

export interface BaseEvent {
  eventId: string;
  timestamp: string;
  source: string;
}

export interface VehiculoPosicionEvent extends BaseEvent {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  conductorId?: string;
  lat: number;
  lng: number;
  velocidadKmh: number;
  proximaParadaId: string;
  distanciaProximaParadaM: number;
  retrasoSegundos: number;
  ocupacionPorcentaje: number;
}

export interface BusRetrasadoEvent extends BaseEvent {
  vehiculoId: string;
  linea: string;
  corredorId: string;
  conductorId?: string;
  tramoId: string;
  proximaParadaId: string;
  retrasoMinutos: number;
  detectadoEn: string;
}

export interface EmergenciaDetectadaEvent extends BaseEvent {
  emergenciaId: string;
  tipoEmergencia: 'AMBULANCIA' | 'BOMBEROS' | 'POLICIA';
  corredorId: string;
  lat: number;
  lng: number;
  prioridad: number;
}

export interface SemaforoComandoEvent extends BaseEvent {
  comandoId: string;
  semaforoId: string;
  corredorId: string;
  prioridad: 'EMERGENCIA' | 'BUS_RETRASADO';
  accion: 'EXTENDER_VERDE' | 'CAMBIO_INMEDIATO_VERDE';
  duracionSegundos: number;
  payloadCompacto: string;
  bytes: number;
}

export interface SemaforoAcuseEvent extends BaseEvent {
  comandoId: string;
  semaforoId: string;
  estado: 'ACEPTADO' | 'RECHAZADO';
  motivo?: string;
  bytesRecibidos: number;
  recibidoEn: string;
}

export interface CongestionPrevistaEvent extends BaseEvent {
  prediccionId: string;
  corredorId: string;
  corredorNombre: string;
  horizonteMinutos: number;
  indiceCongestionPrevisto: number;
  velocidadActualKmh: number;
  velocidadHistoricaKmh: number;
  severidad: 'MEDIA' | 'ALTA' | 'CRITICA';
}

export interface BusReenrutadoEvent extends BaseEvent {
  reenrutamientoId: string;
  vehiculoId: string;
  linea: string;
  conductorId?: string;
  corredorOrigenId: string;
  rutaOriginal: string[];
  rutaNueva: string[];
  motivo: string;
  detectadoEn: string;
  publicadoEn: string;
  latenciaMs: number;
  actor: string;
}

export interface TarifaCambiadaEvent extends BaseEvent {
  tarifaId: string;
  version: number;
  modo: 'BUS' | 'METRO' | 'SCOOTER' | 'TRANSBORDO';
  valorAnterior: number;
  valorNuevo: number;
  vigenteDesde: string;
  cambiadoPor: string;
  motivo?: string;
}

export interface ViajePagadoEvent extends BaseEvent {
  viajeId: string;
  ciudadanoId: string;
  medioPago: 'NFC' | 'APP' | 'QR';
  modos: string[];
  corredorId?: string;
  montoTotal: number;
  descuentoTransbordo: number;
  co2EvitadoGramos: number;
}

export interface VehiculoCompartidoEventoEvent extends BaseEvent {
  vehiculoId: string;
  tipo: 'SCOOTER' | 'BICICLETA';
  proveedor: string;
  accion: 'RESERVADO' | 'DESBLOQUEADO' | 'FALLO_DESBLOQUEO' | 'FINALIZADO' | 'DANIO_REPORTADO';
  ciudadanoId?: string;
  bateriaPorcentaje: number;
  zona?: string;
}

export interface KafkaEventMap {
  [KAFKA_TOPICS.VEHICULO_POSICION]: VehiculoPosicionEvent;
  [KAFKA_TOPICS.BUS_RETRASADO]: BusRetrasadoEvent;
  [KAFKA_TOPICS.EMERGENCIA_DETECTADA]: EmergenciaDetectadaEvent;
  [KAFKA_TOPICS.SEMAFORO_COMANDO]: SemaforoComandoEvent;
  [KAFKA_TOPICS.SEMAFORO_ACUSE]: SemaforoAcuseEvent;
  [KAFKA_TOPICS.CONGESTION_PREVISTA]: CongestionPrevistaEvent;
  [KAFKA_TOPICS.BUS_REENRUTADO]: BusReenrutadoEvent;
  [KAFKA_TOPICS.TARIFA_CAMBIADA]: TarifaCambiadaEvent;
  [KAFKA_TOPICS.VIAJE_PAGADO]: ViajePagadoEvent;
  [KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO]: VehiculoCompartidoEventoEvent;
}
