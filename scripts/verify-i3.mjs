import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { setTimeout as pause } from 'node:timers/promises';

const require = createRequire(import.meta.url);
const { KafkaEventProducer, KAFKA_TOPICS, KafkaEventConsumer } = require('../packages/shared/dist');
const url = process.env.I3_API_URL ?? 'http://localhost:3000/api';
const password = process.env.I3_DEMO_PASSWORD;
assert.ok(password, 'Usa I3_DEMO_PASSWORD para las credenciales del entorno de prueba aislado');

async function request(path, { token, body, expected = 200, csv = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(url + path, {
    method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  const data = csv ? await response.text() : await response.json();
  assert.equal(response.status, expected, path + ' ' + JSON.stringify(data));
  return data;
}

const login = async (role) => (await request('/auth/login', { body: { email: role + '@urbanflow.bo', password } })).token;
const [ciudadano, operador, auditor] = await Promise.all(['ciudadano', 'operador', 'auditor'].map(login));
const producer = new KafkaEventProducer('i3-smoke-producer');
const consumer = new KafkaEventConsumer('i3-smoke-consumer', 'i3-smoke-' + randomUUID());
const observedTrips = new Map();
try {
  await consumer.subscribe([KAFKA_TOPICS.VIAJE_PAGADO], async (event) => {
    observedTrips.set(event.viajeId, event);
  }, { fromBeginning: true });
  const inicio = await request('/pagos/monedero', { token: ciudadano });
  assert.deepEqual([...inicio.medios].sort(), ['APP', 'NFC', 'QR']);
  const vigentes = await request('/pagos/tarifas', { token: ciudadano });
  const current = Object.fromEntries(vigentes.map((tarifa) => [tarifa.modo, tarifa]));
  const cents = (modo) => current[modo].centavos;
  const menor = Math.max(cents('BUS') + cents('METRO') - Math.min(cents('METRO'), cents('TRANSBORDO')), 1);
  const recarga = { id: randomUUID(), centavos: cents('BUS') * 3 + cents('METRO') + menor + 150 };
  const wallet = await request('/pagos/recargas', { token: ciudadano, body: recarga });
  assert.equal(wallet.saldo, inicio.saldo + recarga.centavos);
  assert.deepEqual(await request('/pagos/recargas', { token: ciudadano, body: recarga }), wallet);
  await request('/pagos/recargas', { token: ciudadano, body: { ...recarga, centavos: recarga.centavos + 1 }, expected: 409 });

  const trip = { id: randomUUID(), medio: 'NFC', tramos: [{ modo: 'BUS', minutos: 0 }, { modo: 'METRO', minutos: 60 }] };
  const pago = await request('/pagos/viajes', { token: ciudadano, body: trip });
  assert.equal(pago.descuento, Math.min(cents('METRO'), cents('TRANSBORDO')));
  assert.equal(pago.centavos, cents('BUS') + cents('METRO') - pago.descuento);
  assert.deepEqual(await request('/pagos/viajes', { token: ciudadano, body: trip }), pago);
  const sinDescuento = await request('/pagos/viajes', {
    token: ciudadano, body: { ...trip, id: randomUUID(), medio: 'QR', tramos: [{ modo: 'BUS', minutos: 0 }, { modo: 'METRO', minutos: 61 }] },
  });
  assert.equal(sinDescuento.descuento, 0);
  await request('/pagos/viajes', { token: ciudadano, body: { ...trip, id: randomUUID(), tramos: [{ modo: 'BUS', minutos: 5 }] }, expected: 400 });
  const insuficiente = await request('/pagos/viajes', {
    token: ciudadano,
    body: { id: randomUUID(), medio: 'APP', tramos: Array.from({ length: 20 }, (_, minutos) => ({ modo: 'SCOOTER', minutos })) },
    expected: 409,
  });
  assert.equal(insuficiente.code, 'SALDO_INSUFICIENTE');
  const actual = await request('/pagos/monedero', { token: ciudadano });
  assert.equal(actual.saldo, sinDescuento.saldo);
  const buses = Math.floor(actual.saldo / (2 * cents('BUS'))) + 1;
  assert.ok(buses <= 20 && buses * cents('BUS') <= actual.saldo, 'Usa un monedero de prueba con poco saldo');
  const attempts = await Promise.all(Array.from({ length: 2 }, async () => {
    const response = await fetch(url + '/pagos/viajes', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + ciudadano, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: randomUUID(), medio: 'APP', tramos: Array.from({ length: buses }, (_, minutos) => ({ modo: 'BUS', minutos })),
      }),
      signal: AbortSignal.timeout(12000),
    });
    return { status: response.status, body: await response.json() };
  }));
  assert.deepEqual(attempts.map((item) => item.status).sort(), [200, 409]);
  assert.equal(attempts.find((item) => item.status === 409).body.code, 'SALDO_INSUFICIENTE');
  const final = await request('/pagos/monedero', { token: ciudadano });
  assert.equal(final.saldo, actual.saldo - buses * cents('BUS'));
  console.log('HU-05: dos cargos simultáneos conservan el saldo y solo se cobra un viaje');
  console.log('HU-05: recarga, idempotencia, frontera de 60 minutos, validación y saldo insuficiente');

  const tarifa = { modo: 'BUS', centavos: cents('BUS') + 11, motivo: 'Prueba de integración I3' };
  await request('/pagos/tarifas', { token: ciudadano, body: tarifa, expected: 403 });
  const changed = await request('/pagos/tarifas', { token: operador, body: tarifa });
  assert.equal(changed.version, current.BUS.version + 1);
  const reenrutado = {
    eventId: randomUUID(), timestamp: new Date().toISOString(), source: 'prueba-i3',
    reenrutamientoId: randomUUID(), vehiculoId: 'BUS-DEMO', linea: 'DEMO', corredorOrigenId: 'DEMO',
    rutaOriginal: ['A', 'B'], rutaNueva: ['A', 'C', 'B'], motivo: 'Desvío de prueba',
    detectadoEn: new Date().toISOString(), publicadoEn: new Date().toISOString(), latenciaMs: 100, actor: 'simulador',
  };
  for (let i = 0; i < 2; i++) {
    await producer.publish(KAFKA_TOPICS.BUS_REENRUTADO, reenrutado.vehiculoId, reenrutado);
  }

  const date = new Date();
  const quarter = date.getUTCFullYear() + '-Q' + Math.ceil((date.getUTCMonth() + 1) / 3);
  const day = date.toISOString().slice(0, 10);
  const filter = '?trimestre=' + quarter + '&desde=' + day + '&hasta=' + day;
  let rows = [];
  for (let i = 0; i < 40; i++) {
    rows = await request('/auditoria/registros' + filter, { token: auditor });
    if (observedTrips.has(trip.id) && rows.some((row) => row.evento_id === reenrutado.eventId) &&
      rows.some((row) => row.evento.tarifaId === changed.id)) break;
    await pause(500);
  }
  assert.equal(observedTrips.get(trip.id)?.medioPago, 'NFC');
  assert.equal(observedTrips.get(trip.id)?.montoTotal, pago.centavos / 100);
  assert.equal(rows.filter((row) => row.evento_id === reenrutado.eventId).length, 1);
  assert.ok(rows.some((row) => row.evento.tarifaId === changed.id && row.evento.valorNuevo === tarifa.centavos / 100));
  const filtered = await request('/auditoria/registros' + filter + '&tipo=bus.reenrutado', { token: auditor });
  assert.ok(filtered.some((row) => row.evento_id === reenrutado.eventId));
  assert.ok(filtered.every((row) => row.tipo === 'bus.reenrutado'));
  const integrity = await request('/auditoria/integridad', { token: auditor });
  assert.equal(integrity.valida, true);
  assert.ok(integrity.comprobados >= 2);
  const csv = await request('/auditoria/exportar' + filter, { token: auditor, csv: true });
  assert.ok(csv.startsWith('secuencia,evento_id,tipo,'));
  assert.ok(csv.includes(reenrutado.eventId));
  await request('/auditoria/registros', { token: ciudadano, expected: 403 });
  console.log('HU-05/HU-06: Kafka, versionado de tarifa, ingesta sin duplicados, filtros, integridad, CSV y roles');
} finally {
  await Promise.all([producer.disconnect(), consumer.disconnect()]);
}
