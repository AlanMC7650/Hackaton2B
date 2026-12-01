// UrbanFlow Neo4j idempotent seed (HU-04 CA-05: 25+ stops, 4 modes: BUS, METRO, SCOOTER, CAMINATA)
// Owned by I2 (ms-rutas) - can be extended or executed directly from ms-rutas bootstrap.

CREATE CONSTRAINT parada_id_unique IF NOT EXISTS
FOR (p:Parada) REQUIRE p.id IS UNIQUE;

UNWIND [
  { id: 'P01', nombre: 'Terminal Norte', zona: 'Norte', lat: -16.4750, lng: -68.1400 },
  { id: 'P02', nombre: 'Plaza Libertad', zona: 'Norte', lat: -16.4810, lng: -68.1360 },
  { id: 'P03', nombre: 'Estacion Central Metro', zona: 'Centro', lat: -16.4890, lng: -68.1350 },
  { id: 'P04', nombre: 'Av. Comercio', zona: 'Centro', lat: -16.4930, lng: -68.1320 },
  { id: 'P05', nombre: 'Plaza Mayor', zona: 'Centro', lat: -16.4957, lng: -68.1336 },
  { id: 'P06', nombre: 'Campus Universitario', zona: 'Centro', lat: -16.5010, lng: -68.1300 },
  { id: 'P07', nombre: 'Hospital General', zona: 'Este', lat: -16.5045, lng: -68.1220 },
  { id: 'P08', nombre: 'Parque Urbano Central', zona: 'Centro', lat: -16.5030, lng: -68.1270 },
  { id: 'P09', nombre: 'Distrito Financiero', zona: 'Centro', lat: -16.5080, lng: -68.1290 },
  { id: 'P10', nombre: 'Estacion Sopocachi', zona: 'Oeste', lat: -16.5110, lng: -68.1280 },
  { id: 'P11', nombre: 'Plaza Avaroa', zona: 'Oeste', lat: -16.5140, lng: -68.1260 },
  { id: 'P12', nombre: 'Mercado Rodriguez', zona: 'Oeste', lat: -16.4990, lng: -68.1390 },
  { id: 'P13', nombre: 'Estadio Olimpico', zona: 'Este', lat: -16.4995, lng: -68.1225 },
  { id: 'P14', nombre: 'Miraflores Norte', zona: 'Este', lat: -16.4920, lng: -68.1210 },
  { id: 'P15', nombre: 'Miraflores Sur', zona: 'Este', lat: -16.5070, lng: -68.1180 },
  { id: 'P16', nombre: 'Curva de Holguin', zona: 'Sur', lat: -16.5200, lng: -68.1130 },
  { id: 'P17', nombre: 'Obrajes Calle 8', zona: 'Sur', lat: -16.5260, lng: -68.1070 },
  { id: 'P18', nombre: 'Obrajes Calle 17', zona: 'Sur', lat: -16.5310, lng: -68.1010 },
  { id: 'P19', nombre: 'Calacoto Calle 10', zona: 'Sur', lat: -16.5380, lng: -68.0910 },
  { id: 'P20', nombre: 'Calacoto Calle 21', zona: 'Sur', lat: -16.5415, lng: -68.0810 },
  { id: 'P21', nombre: 'San Miguel', zona: 'Sur', lat: -16.5430, lng: -68.0770 },
  { id: 'P22', nombre: 'Achumani Entrada', zona: 'Sur', lat: -16.5340, lng: -68.0740 },
  { id: 'P23', nombre: 'Irpavi Terminal', zona: 'Sur', lat: -16.5280, lng: -68.0840 },
  { id: 'P24', nombre: 'Cota Cota Campus', zona: 'Sur', lat: -16.5390, lng: -68.0650 },
  { id: 'P25', nombre: 'Zona Franca Industrial', zona: 'Oeste', lat: -16.5050, lng: -68.1480 }
] AS stop
MERGE (p:Parada { id: stop.id })
SET p.nombre = stop.nombre, p.zona = stop.zona, p.lat = stop.lat, p.lng = stop.lng;

UNWIND [
  { from: 'P01', to: 'P02', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 6, costo: 2.5, co2Gramos: 85 },
  { from: 'P02', to: 'P03', modo: 'BUS', linea: 'B-01', corredorId: 'COR-01', tiempoMin: 7, costo: 2.5, co2Gramos: 90 },
  { from: 'P03', to: 'P05', modo: 'METRO', linea: 'M-01', corredorId: 'COR-01', tiempoMin: 4, costo: 3.0, co2Gramos: 25 },
  { from: 'P05', to: 'P06', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-04', tiempoMin: 8, costo: 0.0, co2Gramos: 0 },
  { from: 'P05', to: 'P06', modo: 'SCOOTER', linea: 'SC-01', corredorId: 'COR-04', tiempoMin: 3, costo: 4.5, co2Gramos: 8 },
  { from: 'P05', to: 'P09', modo: 'METRO', linea: 'M-01', corredorId: 'COR-05', tiempoMin: 5, costo: 3.0, co2Gramos: 30 },
  { from: 'P06', to: 'P08', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-04', tiempoMin: 5, costo: 0.0, co2Gramos: 0 },
  { from: 'P06', to: 'P07', modo: 'BUS', linea: 'B-04', corredorId: 'COR-02', tiempoMin: 6, costo: 2.5, co2Gramos: 80 },
  { from: 'P08', to: 'P13', modo: 'SCOOTER', linea: 'SC-02', corredorId: 'COR-02', tiempoMin: 4, costo: 5.0, co2Gramos: 10 },
  { from: 'P09', to: 'P10', modo: 'BUS', linea: 'B-02', corredorId: 'COR-05', tiempoMin: 5, costo: 2.5, co2Gramos: 75 },
  { from: 'P10', to: 'P11', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-05', tiempoMin: 6, costo: 0.0, co2Gramos: 0 },
  { from: 'P10', to: 'P16', modo: 'METRO', linea: 'M-02', corredorId: 'COR-03', tiempoMin: 6, costo: 3.0, co2Gramos: 35 },
  { from: 'P15', to: 'P16', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 8, costo: 2.5, co2Gramos: 110 },
  { from: 'P16', to: 'P17', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 6, costo: 2.5, co2Gramos: 90 },
  { from: 'P17', to: 'P18', modo: 'BUS', linea: 'B-03', corredorId: 'COR-03', tiempoMin: 5, costo: 2.5, co2Gramos: 80 },
  { from: 'P18', to: 'P19', modo: 'METRO', linea: 'M-02', corredorId: 'COR-03', tiempoMin: 5, costo: 3.0, co2Gramos: 28 },
  { from: 'P19', to: 'P20', modo: 'SCOOTER', linea: 'SC-03', corredorId: 'COR-03', tiempoMin: 5, costo: 5.5, co2Gramos: 12 },
  { from: 'P19', to: 'P20', modo: 'BUS', linea: 'B-05', corredorId: 'COR-03', tiempoMin: 7, costo: 2.5, co2Gramos: 95 },
  { from: 'P20', to: 'P21', modo: 'CAMINATA', linea: 'WALK', corredorId: 'COR-03', tiempoMin: 6, costo: 0.0, co2Gramos: 0 },
  { from: 'P21', to: 'P24', modo: 'BUS', linea: 'B-05', corredorId: 'COR-03', tiempoMin: 9, costo: 2.5, co2Gramos: 120 },
  { from: 'P03', to: 'P12', modo: 'BUS', linea: 'B-06', corredorId: 'COR-05', tiempoMin: 6, costo: 2.5, co2Gramos: 82 },
  { from: 'P12', to: 'P25', modo: 'BUS', linea: 'B-06', corredorId: 'COR-05', tiempoMin: 9, costo: 2.5, co2Gramos: 115 },
  { from: 'P07', to: 'P14', modo: 'BUS', linea: 'B-04', corredorId: 'COR-02', tiempoMin: 7, costo: 2.5, co2Gramos: 88 },
  { from: 'P07', to: 'P15', modo: 'BUS', linea: 'B-04', corredorId: 'COR-02', tiempoMin: 6, costo: 2.5, co2Gramos: 78 },
  { from: 'P18', to: 'P23', modo: 'BUS', linea: 'B-07', corredorId: 'COR-03', tiempoMin: 7, costo: 2.5, co2Gramos: 92 },
  { from: 'P21', to: 'P22', modo: 'SCOOTER', linea: 'SC-04', corredorId: 'COR-03', tiempoMin: 6, costo: 6.0, co2Gramos: 14 }
] AS tramo
MATCH (a:Parada { id: tramo.from }), (b:Parada { id: tramo.to })
MERGE (a)-[r:CONECTA { modo: tramo.modo, linea: tramo.linea }]->(b)
SET r.corredorId = tramo.corredorId,
    r.tiempoMin = tramo.tiempoMin,
    r.costo = tramo.costo,
    r.co2Gramos = tramo.co2Gramos;
