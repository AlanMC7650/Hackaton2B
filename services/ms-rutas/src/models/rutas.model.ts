export type ModoTransporte = 'BUS' | 'METRO' | 'SCOOTER' | 'CAMINATA';

export interface ParadaNode {
  id: string;
  nombre: string;
  zona: string;
  lat: number;
  lng: number;
}

export interface TramoRel {
  desde: string;
  hasta: string;
  modo: ModoTransporte;
  linea: string;
  corredorId: string;
  tiempoMin: number;
  costo: number;
  co2Gramos: number;
}

export interface OpcionRuta {
  criterio: 'MAS_RAPIDA' | 'MAS_BARATA' | 'MENOS_CO2';
  tramos: TramoRel[];
  tiempoTotalMin: number;
  costoTotal: number;
  co2TotalGramos: number;
  co2EvitadoVsAutoGramos: number;
}
