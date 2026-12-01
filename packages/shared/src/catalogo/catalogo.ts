/**
 * Catalogo comun de la ciudad simulada (HU-02).
 *
 * Fuente unica de ids para todo el equipo:
 *  - Paradas: mismos ids y coordenadas que infra/neo4j/seed-routes.cypher (ms-rutas, I2).
 *  - Corredores: mismos ids y nombres que infra/minio/historico_corredores.csv (ms-congestion, I5).
 *  - Lineas: recorridos fijos que sigue el simulador GPS (ms-telemetria, I2).
 *  - Semaforos: 15 intersecciones controladas por NTCIP (ms-semaforos, I4).
 */

export type Zona = 'Norte' | 'Centro' | 'Este' | 'Oeste' | 'Sur';

export interface ParadaCatalogo {
  id: string;
  nombre: string;
  zona: Zona;
  lat: number;
  lng: number;
}

export interface CorredorCatalogo {
  id: string;
  nombre: string;
  zona: Zona;
}

export interface LineaCatalogo {
  id: string;
  nombre: string;
  tipo: 'BUS' | 'METRO';
  corredorId: string;
  /** Recorrido fijo, en orden. El vehiculo va y vuelve sobre esta secuencia. */
  paradas: string[];
  /** Velocidad nominal de horario, en km/h. */
  velocidadNominalKmh: number;
}

export interface SemaforoCatalogo {
  id: string;
  interseccion: string;
  corredorId: string;
  /** Parada mas cercana: sirve para buscar los semaforos del recorrido proximo de un bus. */
  paradaId: string;
  lat: number;
  lng: number;
}

export const PARADAS: ParadaCatalogo[] = [
  { id: 'P01', nombre: 'Terminal Norte', zona: 'Norte', lat: -16.475, lng: -68.14 },
  { id: 'P02', nombre: 'Plaza Libertad', zona: 'Norte', lat: -16.481, lng: -68.136 },
  { id: 'P03', nombre: 'Estacion Central Metro', zona: 'Centro', lat: -16.489, lng: -68.135 },
  { id: 'P04', nombre: 'Av. Comercio', zona: 'Centro', lat: -16.493, lng: -68.132 },
  { id: 'P05', nombre: 'Plaza Mayor', zona: 'Centro', lat: -16.4957, lng: -68.1336 },
  { id: 'P06', nombre: 'Campus Universitario', zona: 'Centro', lat: -16.501, lng: -68.13 },
  { id: 'P07', nombre: 'Hospital General', zona: 'Este', lat: -16.5045, lng: -68.122 },
  { id: 'P08', nombre: 'Parque Urbano Central', zona: 'Centro', lat: -16.503, lng: -68.127 },
  { id: 'P09', nombre: 'Distrito Financiero', zona: 'Centro', lat: -16.508, lng: -68.129 },
  { id: 'P10', nombre: 'Estacion Sopocachi', zona: 'Oeste', lat: -16.511, lng: -68.128 },
  { id: 'P11', nombre: 'Plaza Avaroa', zona: 'Oeste', lat: -16.514, lng: -68.126 },
  { id: 'P12', nombre: 'Mercado Rodriguez', zona: 'Oeste', lat: -16.499, lng: -68.139 },
  { id: 'P13', nombre: 'Estadio Olimpico', zona: 'Este', lat: -16.4995, lng: -68.1225 },
  { id: 'P14', nombre: 'Miraflores Norte', zona: 'Este', lat: -16.492, lng: -68.121 },
  { id: 'P15', nombre: 'Miraflores Sur', zona: 'Este', lat: -16.507, lng: -68.118 },
  { id: 'P16', nombre: 'Curva de Holguin', zona: 'Sur', lat: -16.52, lng: -68.113 },
  { id: 'P17', nombre: 'Obrajes Calle 8', zona: 'Sur', lat: -16.526, lng: -68.107 },
  { id: 'P18', nombre: 'Obrajes Calle 17', zona: 'Sur', lat: -16.531, lng: -68.101 },
  { id: 'P19', nombre: 'Calacoto Calle 10', zona: 'Sur', lat: -16.538, lng: -68.091 },
  { id: 'P20', nombre: 'Calacoto Calle 21', zona: 'Sur', lat: -16.5415, lng: -68.081 },
  { id: 'P21', nombre: 'San Miguel', zona: 'Sur', lat: -16.543, lng: -68.077 },
  { id: 'P22', nombre: 'Achumani Entrada', zona: 'Sur', lat: -16.534, lng: -68.074 },
  { id: 'P23', nombre: 'Irpavi Terminal', zona: 'Sur', lat: -16.528, lng: -68.084 },
  { id: 'P24', nombre: 'Cota Cota Campus', zona: 'Sur', lat: -16.539, lng: -68.065 },
  { id: 'P25', nombre: 'Zona Franca Industrial', zona: 'Oeste', lat: -16.505, lng: -68.148 },
];

export const CORREDORES: CorredorCatalogo[] = [
  { id: 'COR-01', nombre: 'Av. Central Norte', zona: 'Norte' },
  { id: 'COR-02', nombre: 'Anillo Periferico Este', zona: 'Este' },
  { id: 'COR-03', nombre: 'Eje Metropolitano Sur', zona: 'Sur' },
  { id: 'COR-04', nombre: 'Boulevard Universitario', zona: 'Centro' },
  { id: 'COR-05', nombre: 'Corredor Financiero Oeste', zona: 'Oeste' },
];

export const LINEAS: LineaCatalogo[] = [
  {
    id: 'B-01',
    nombre: 'Linea 1 Norte - Centro',
    tipo: 'BUS',
    corredorId: 'COR-01',
    paradas: ['P01', 'P02', 'P03', 'P04', 'P05'],
    velocidadNominalKmh: 22,
  },
  {
    id: 'B-02',
    nombre: 'Linea 2 Financiero',
    tipo: 'BUS',
    corredorId: 'COR-05',
    paradas: ['P12', 'P05', 'P09', 'P10', 'P11'],
    velocidadNominalKmh: 20,
  },
  {
    id: 'B-03',
    nombre: 'Linea 3 Eje Sur',
    tipo: 'BUS',
    corredorId: 'COR-03',
    paradas: ['P15', 'P16', 'P17', 'P18', 'P19', 'P20', 'P21', 'P24'],
    velocidadNominalKmh: 28,
  },
  {
    id: 'B-04',
    nombre: 'Linea 4 Periferico Este',
    tipo: 'BUS',
    corredorId: 'COR-02',
    paradas: ['P06', 'P07', 'P14', 'P13', 'P15'],
    velocidadNominalKmh: 24,
  },
  {
    id: 'B-08',
    nombre: 'Linea 8 Universitaria',
    tipo: 'BUS',
    corredorId: 'COR-04',
    paradas: ['P05', 'P06', 'P08', 'P13'],
    velocidadNominalKmh: 18,
  },
  {
    id: 'M-01',
    nombre: 'Metro Linea Roja',
    tipo: 'METRO',
    corredorId: 'COR-01',
    paradas: ['P03', 'P05', 'P09'],
    velocidadNominalKmh: 45,
  },
  {
    id: 'M-02',
    nombre: 'Metro Linea Verde',
    tipo: 'METRO',
    corredorId: 'COR-03',
    paradas: ['P10', 'P16', 'P18', 'P19'],
    velocidadNominalKmh: 50,
  },
];

export const SEMAFOROS: SemaforoCatalogo[] = [
  { id: 'SEM-01', interseccion: 'Terminal Norte / Av. Central', corredorId: 'COR-01', paradaId: 'P01', lat: -16.4762, lng: -68.1392 },
  { id: 'SEM-02', interseccion: 'Plaza Libertad', corredorId: 'COR-01', paradaId: 'P02', lat: -16.4822, lng: -68.1358 },
  { id: 'SEM-03', interseccion: 'Av. Comercio / Ayacucho', corredorId: 'COR-01', paradaId: 'P04', lat: -16.4935, lng: -68.1325 },
  { id: 'SEM-04', interseccion: 'Plaza Mayor', corredorId: 'COR-05', paradaId: 'P05', lat: -16.4962, lng: -68.1331 },
  { id: 'SEM-05', interseccion: 'Distrito Financiero', corredorId: 'COR-05', paradaId: 'P09', lat: -16.5075, lng: -68.1293 },
  { id: 'SEM-06', interseccion: 'Sopocachi / 6 de Agosto', corredorId: 'COR-05', paradaId: 'P10', lat: -16.5115, lng: -68.1276 },
  { id: 'SEM-07', interseccion: 'Campus Universitario', corredorId: 'COR-04', paradaId: 'P06', lat: -16.5014, lng: -68.1296 },
  { id: 'SEM-08', interseccion: 'Parque Urbano Central', corredorId: 'COR-04', paradaId: 'P08', lat: -16.5026, lng: -68.1265 },
  { id: 'SEM-09', interseccion: 'Hospital General', corredorId: 'COR-02', paradaId: 'P07', lat: -16.5041, lng: -68.1224 },
  { id: 'SEM-10', interseccion: 'Miraflores Norte', corredorId: 'COR-02', paradaId: 'P14', lat: -16.4925, lng: -68.1214 },
  { id: 'SEM-11', interseccion: 'Miraflores Sur', corredorId: 'COR-02', paradaId: 'P15', lat: -16.5066, lng: -68.1184 },
  { id: 'SEM-12', interseccion: 'Curva de Holguin', corredorId: 'COR-03', paradaId: 'P16', lat: -16.5195, lng: -68.1136 },
  { id: 'SEM-13', interseccion: 'Obrajes Calle 8', corredorId: 'COR-03', paradaId: 'P17', lat: -16.5255, lng: -68.1076 },
  { id: 'SEM-14', interseccion: 'Obrajes Calle 17', corredorId: 'COR-03', paradaId: 'P18', lat: -16.5306, lng: -68.1016 },
  { id: 'SEM-15', interseccion: 'Calacoto Calle 21', corredorId: 'COR-03', paradaId: 'P20', lat: -16.5411, lng: -68.0815 },
];

const PARADAS_POR_ID = new Map(PARADAS.map((p) => [p.id, p]));

export function getParada(id: string): ParadaCatalogo | undefined {
  return PARADAS_POR_ID.get(id);
}

export function getLinea(id: string): LineaCatalogo | undefined {
  return LINEAS.find((l) => l.id === id);
}

export function getSemaforosDeCorredor(corredorId: string): SemaforoCatalogo[] {
  return SEMAFOROS.filter((s) => s.corredorId === corredorId);
}

/** Semaforos ubicados en las paradas dadas (p. ej. las proximas paradas de un bus). */
export function getSemaforosEnParadas(paradaIds: string[]): SemaforoCatalogo[] {
  const set = new Set(paradaIds);
  return SEMAFOROS.filter((s) => set.has(s.paradaId));
}

/** Distancia en metros entre dos coordenadas (haversine). */
export function distanciaMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
