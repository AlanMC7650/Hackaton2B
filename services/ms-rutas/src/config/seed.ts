import { getNeo4jDriver } from './data-source';

export interface SeedParada {
  id: string;
  nombre: string;
  zona: string;
  lat: number;
  lng: number;
}

export interface SeedTramo {
  from: string;
  to: string;
  modo: 'BUS' | 'METRO' | 'SCOOTER' | 'CAMINATA';
  linea: string;
  corredorId: string;
  tiempoMin: number;
  costo: number;
  co2Gramos: number;
  distanciaKm: number;
}

export const SEED_PARADAS: SeedParada[] = [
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

// Bidirectional corridor graph with competing modal choices (fast vs cheap vs low-CO2)
export const SEED_TRAMOS: SeedTramo[] = [
  // Norte -> Centro (COR-01)
  { from: 'P01', to: 'P02', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 7, costo: 2.0, co2Gramos: 95, distanciaKm: 1.1 },
  { from: 'P01', to: 'P02', modo: 'SCOOTER', linea: 'SC-N1', corredorId: 'COR-01', tiempoMin: 5, costo: 5.5, co2Gramos: 10, distanciaKm: 1.1 },
  { from: 'P01', to: 'P02', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-01', tiempoMin: 14, costo: 0, co2Gramos: 0, distanciaKm: 1.0 },

  { from: 'P02', to: 'P03', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 8, costo: 2.0, co2Gramos: 105, distanciaKm: 1.2 },
  { from: 'P02', to: 'P03', modo: 'METRO', linea: 'M-01', corredorId: 'COR-01', tiempoMin: 4, costo: 3.5, co2Gramos: 22, distanciaKm: 1.2 },
  { from: 'P02', to: 'P03', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-01', tiempoMin: 15, costo: 0, co2Gramos: 0, distanciaKm: 1.1 },

  { from: 'P03', to: 'P04', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 5, costo: 2.0, co2Gramos: 70, distanciaKm: 0.7 },
  { from: 'P03', to: 'P04', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-01', tiempoMin: 9, costo: 0, co2Gramos: 0, distanciaKm: 0.7 },
  { from: 'P04', to: 'P05', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-01', tiempoMin: 5, costo: 0, co2Gramos: 0, distanciaKm: 0.4 },
  { from: 'P03', to: 'P05', modo: 'METRO', linea: 'M-01', corredorId: 'COR-01', tiempoMin: 4, costo: 3.5, co2Gramos: 24, distanciaKm: 1.1 },
  { from: 'P03', to: 'P05', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 8, costo: 2.0, co2Gramos: 98, distanciaKm: 1.1 },

  // Centro <-> Universitario <-> Financiero <-> Sopocachi (COR-04 / COR-05)
  { from: 'P05', to: 'P06', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-04', tiempoMin: 9, costo: 0, co2Gramos: 0, distanciaKm: 0.7 },
  { from: 'P05', to: 'P06', modo: 'SCOOTER', linea: 'SC-01', corredorId: 'COR-04', tiempoMin: 3, costo: 4.5, co2Gramos: 8, distanciaKm: 0.7 },
  { from: 'P05', to: 'P06', modo: 'BUS', linea: 'B-04', corredorId: 'COR-04', tiempoMin: 6, costo: 2.0, co2Gramos: 78, distanciaKm: 0.7 },

  { from: 'P05', to: 'P09', modo: 'METRO', linea: 'M-01', corredorId: 'COR-05', tiempoMin: 5, costo: 3.5, co2Gramos: 28, distanciaKm: 1.5 },
  { from: 'P06', to: 'P08', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-04', tiempoMin: 6, costo: 0, co2Gramos: 0, distanciaKm: 0.5 },
  { from: 'P06', to: 'P09', modo: 'BUS', linea: 'B-02', corredorId: 'COR-05', tiempoMin: 6, costo: 2.0, co2Gramos: 82, distanciaKm: 0.9 },
  { from: 'P06', to: 'P09', modo: 'SCOOTER', linea: 'SC-02', corredorId: 'COR-05', tiempoMin: 4, costo: 5.0, co2Gramos: 9, distanciaKm: 0.9 },
  { from: 'P08', to: 'P09', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-05', tiempoMin: 7, costo: 0, co2Gramos: 0, distanciaKm: 0.6 },

  { from: 'P09', to: 'P10', modo: 'BUS', linea: 'B-02', corredorId: 'COR-05', tiempoMin: 5, costo: 2.0, co2Gramos: 72, distanciaKm: 0.6 },
  { from: 'P09', to: 'P10', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-05', tiempoMin: 8, costo: 0, co2Gramos: 0, distanciaKm: 0.6 },
  { from: 'P09', to: 'P10', modo: 'METRO', linea: 'M-01', corredorId: 'COR-05', tiempoMin: 3, costo: 3.5, co2Gramos: 18, distanciaKm: 0.6 },
  { from: 'P10', to: 'P11', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-05', tiempoMin: 6, costo: 0, co2Gramos: 0, distanciaKm: 0.5 },
  { from: 'P10', to: 'P11', modo: 'SCOOTER', linea: 'SC-02', corredorId: 'COR-05', tiempoMin: 2, costo: 4.0, co2Gramos: 6, distanciaKm: 0.5 },

  // Oeste (Mercado Rodriguez & Zona Franca)
  { from: 'P03', to: 'P12', modo: 'BUS', linea: 'B-05', corredorId: 'COR-05', tiempoMin: 7, costo: 2.0, co2Gramos: 86, distanciaKm: 1.2 },
  { from: 'P05', to: 'P12', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-05', tiempoMin: 10, costo: 0, co2Gramos: 0, distanciaKm: 0.8 },
  { from: 'P12', to: 'P10', modo: 'BUS', linea: 'B-05', corredorId: 'COR-05', tiempoMin: 8, costo: 2.0, co2Gramos: 96, distanciaKm: 1.4 },
  { from: 'P12', to: 'P25', modo: 'BUS', linea: 'B-05', corredorId: 'COR-05', tiempoMin: 10, costo: 2.0, co2Gramos: 120, distanciaKm: 1.7 },
  { from: 'P12', to: 'P25', modo: 'SCOOTER', linea: 'SC-05', corredorId: 'COR-05', tiempoMin: 7, costo: 6.5, co2Gramos: 14, distanciaKm: 1.7 },

  // Este (Miraflores / Hospital / Estadio - COR-02)
  { from: 'P06', to: 'P07', modo: 'BUS', linea: 'B-02', corredorId: 'COR-02', tiempoMin: 7, costo: 2.0, co2Gramos: 85, distanciaKm: 1.0 },
  { from: 'P08', to: 'P13', modo: 'SCOOTER', linea: 'SC-02', corredorId: 'COR-02', tiempoMin: 4, costo: 4.5, co2Gramos: 9, distanciaKm: 0.8 },
  { from: 'P08', to: 'P13', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-02', tiempoMin: 10, costo: 0, co2Gramos: 0, distanciaKm: 0.8 },
  { from: 'P13', to: 'P07', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-02', tiempoMin: 6, costo: 0, co2Gramos: 0, distanciaKm: 0.5 },
  { from: 'P13', to: 'P14', modo: 'BUS', linea: 'B-02', corredorId: 'COR-02', tiempoMin: 6, costo: 2.0, co2Gramos: 76, distanciaKm: 0.9 },
  { from: 'P07', to: 'P15', modo: 'BUS', linea: 'B-02', corredorId: 'COR-02', tiempoMin: 6, costo: 2.0, co2Gramos: 78, distanciaKm: 0.8 },
  { from: 'P07', to: 'P15', modo: 'SCOOTER', linea: 'SC-02', corredorId: 'COR-02', tiempoMin: 4, costo: 4.5, co2Gramos: 8, distanciaKm: 0.8 },
  { from: 'P14', to: 'P03', modo: 'BUS', linea: 'B-02', corredorId: 'COR-02', tiempoMin: 9, costo: 2.0, co2Gramos: 108, distanciaKm: 1.6 },

  // Sur (Sopocachi / Miraflores -> Curva Holguin -> Obrajes -> Calacoto -> San Miguel -> Cota Cota - COR-03)
  { from: 'P10', to: 'P16', modo: 'METRO', linea: 'M-02', corredorId: 'COR-03', tiempoMin: 6, costo: 3.5, co2Gramos: 32, distanciaKm: 2.0 },
  { from: 'P10', to: 'P16', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 11, costo: 2.0, co2Gramos: 135, distanciaKm: 2.1 },
  { from: 'P15', to: 'P16', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 8, costo: 2.0, co2Gramos: 105, distanciaKm: 1.6 },
  { from: 'P15', to: 'P16', modo: 'SCOOTER', linea: 'SC-03', corredorId: 'COR-03', tiempoMin: 7, costo: 6.0, co2Gramos: 14, distanciaKm: 1.6 },

  { from: 'P16', to: 'P17', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 6, costo: 2.0, co2Gramos: 88, distanciaKm: 1.0 },
  { from: 'P16', to: 'P17', modo: 'SCOOTER', linea: 'SC-03', corredorId: 'COR-03', tiempoMin: 4, costo: 5.0, co2Gramos: 10, distanciaKm: 1.0 },
  { from: 'P16', to: 'P17', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 13, costo: 0, co2Gramos: 0, distanciaKm: 1.0 },

  { from: 'P17', to: 'P18', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 6, costo: 2.0, co2Gramos: 82, distanciaKm: 0.9 },
  { from: 'P17', to: 'P18', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 11, costo: 0, co2Gramos: 0, distanciaKm: 0.9 },
  { from: 'P16', to: 'P18', modo: 'METRO', linea: 'M-02', corredorId: 'COR-03', tiempoMin: 5, costo: 3.5, co2Gramos: 28, distanciaKm: 1.9 },

  { from: 'P18', to: 'P19', modo: 'METRO', linea: 'M-02', corredorId: 'COR-03', tiempoMin: 5, costo: 3.5, co2Gramos: 26, distanciaKm: 1.5 },
  { from: 'P18', to: 'P19', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 9, costo: 2.0, co2Gramos: 112, distanciaKm: 1.5 },
  { from: 'P18', to: 'P23', modo: 'BUS', linea: 'B-04', corredorId: 'COR-03', tiempoMin: 8, costo: 2.0, co2Gramos: 98, distanciaKm: 1.8 },
  { from: 'P23', to: 'P20', modo: 'BUS', linea: 'B-04', corredorId: 'COR-03', tiempoMin: 7, costo: 2.0, co2Gramos: 90, distanciaKm: 1.5 },

  { from: 'P19', to: 'P20', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 7, costo: 2.0, co2Gramos: 94, distanciaKm: 1.2 },
  { from: 'P19', to: 'P20', modo: 'SCOOTER', linea: 'SC-03', corredorId: 'COR-03', tiempoMin: 4, costo: 5.5, co2Gramos: 11, distanciaKm: 1.2 },
  { from: 'P19', to: 'P20', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 15, costo: 0, co2Gramos: 0, distanciaKm: 1.2 },

  { from: 'P20', to: 'P21', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 6, costo: 0, co2Gramos: 0, distanciaKm: 0.5 },
  { from: 'P20', to: 'P21', modo: 'SCOOTER', linea: 'SC-04', corredorId: 'COR-03', tiempoMin: 2, costo: 4.0, co2Gramos: 6, distanciaKm: 0.5 },
  { from: 'P20', to: 'P21', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 4, costo: 2.0, co2Gramos: 60, distanciaKm: 0.5 },

  { from: 'P21', to: 'P22', modo: 'SCOOTER', linea: 'SC-04', corredorId: 'COR-03', tiempoMin: 5, costo: 5.5, co2Gramos: 12, distanciaKm: 1.1 },
  { from: 'P21', to: 'P22', modo: 'BUS', linea: 'B-04', corredorId: 'COR-03', tiempoMin: 8, costo: 2.0, co2Gramos: 95, distanciaKm: 1.1 },
  { from: 'P21', to: 'P24', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 9, costo: 2.0, co2Gramos: 118, distanciaKm: 1.6 },
  { from: 'P21', to: 'P24', modo: 'SCOOTER', linea: 'SC-04', corredorId: 'COR-03', tiempoMin: 6, costo: 6.0, co2Gramos: 14, distanciaKm: 1.6 },
  { from: 'P22', to: 'P24', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 14, costo: 0, co2Gramos: 0, distanciaKm: 1.1 },
];

export async function runIdempotentNeo4jSeed(): Promise<{
  paradas: number;
  tramosBidireccionales: number;
}> {
  const session = getNeo4jDriver().session();
  try {
    await session.run(
      `CREATE CONSTRAINT parada_id_unique IF NOT EXISTS FOR (p:Parada) REQUIRE p.id IS UNIQUE`,
    );

    await session.run(
      `
      UNWIND $paradas AS stop
      MERGE (p:Parada { id: stop.id })
      SET p.nombre = stop.nombre,
          p.zona = stop.zona,
          p.lat = stop.lat,
          p.lng = stop.lng
      `,
      { paradas: SEED_PARADAS },
    );

    const bidirectional = SEED_TRAMOS.flatMap((t) => [
      t,
      { ...t, from: t.to, to: t.from },
    ]);

    await session.run(
      `
      UNWIND $tramos AS tramo
      MATCH (a:Parada { id: tramo.from }), (b:Parada { id: tramo.to })
      MERGE (a)-[r:CONECTA { modo: tramo.modo, linea: tramo.linea }]->(b)
      SET r.corredorId = tramo.corredorId,
          r.tiempoMin = tramo.tiempoMin,
          r.costo = tramo.costo,
          r.co2Gramos = tramo.co2Gramos,
          r.distanciaKm = tramo.distanciaKm
      `,
      { tramos: bidirectional },
    );

    return {
      paradas: SEED_PARADAS.length,
      tramosBidireccionales: bidirectional.length,
    };
  } finally {
    await session.close();
  }
}
