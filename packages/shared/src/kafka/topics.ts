export const KAFKA_TOPICS = {
  VEHICULO_POSICION: 'vehiculo.posicion',
  BUS_RETRASADO: 'bus.retrasado',
  EMERGENCIA_DETECTADA: 'emergencia.detectada',
  SEMAFORO_COMANDO: 'semaforo.comando',
  SEMAFORO_ACUSE: 'semaforo.acuse',
  CONGESTION_PREVISTA: 'congestion.prevista',
  BUS_REENRUTADO: 'bus.reenrutado',
  TARIFA_CAMBIADA: 'tarifa.cambiada',
  VIAJE_PAGADO: 'viaje.pagado',
  VEHICULO_COMPARTIDO_EVENTO: 'vehiculo.compartido.evento',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
