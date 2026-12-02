/**
 * Genera el historico de velocidad por corredor de los ultimos 90 dias (HU-12, data lake).
 *
 * Salida: infra/minio/velocidad_corredor_90d.csv, que minio-init sube a
 *   s3://urbanflow-datalake/curated/velocidad_corredor/velocidad_corredor_90d.csv
 *
 * Columnas:
 *   fecha (YYYY-MM-DD), corredor_id, corredor_nombre, dia_semana (0=domingo..6=sabado),
 *   hora (0-23), velocidad_promedio_kmh, flujo_vehicular, indice_congestion (0-1)
 *
 * Uso: npx tsx scripts/generar-historicos.ts [fechaFin=YYYY-MM-DD]
 * Es determinista: con la misma fecha de fin genera siempre el mismo archivo.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CORREDORES = [
  { id: 'COR-01', nombre: 'Av. Central Norte', velocidadLibre: 32, capacidad: 2200 },
  { id: 'COR-02', nombre: 'Anillo Periferico Este', velocidadLibre: 40, capacidad: 2600 },
  { id: 'COR-03', nombre: 'Eje Metropolitano Sur', velocidadLibre: 36, capacidad: 2800 },
  { id: 'COR-04', nombre: 'Boulevard Universitario', velocidadLibre: 28, capacidad: 1600 },
  { id: 'COR-05', nombre: 'Corredor Financiero Oeste', velocidadLibre: 30, capacidad: 2000 },
];

const DIAS = 90;

/** PRNG determinista (mulberry32). */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Demanda relativa (0-1) por hora: picos a las 7-8 y 17-19, valle de madrugada. */
function demandaPorHora(hora: number, finDeSemana: boolean): number {
  const pico = (h: number, centro: number, ancho: number) =>
    Math.exp(-((h - centro) ** 2) / (2 * ancho ** 2));
  const base = 0.12 + 0.35 * pico(hora, 13, 4);
  if (finDeSemana) return Math.min(1, base + 0.3 * pico(hora, 12, 3));
  return Math.min(1, base + 0.75 * pico(hora, 7.5, 1.2) + 0.7 * pico(hora, 18, 1.5));
}

function main() {
  const fin = process.argv[2] ? new Date(`${process.argv[2]}T00:00:00Z`) : new Date('2026-12-01T00:00:00Z');
  const rand = prng(20261201);
  const filas: string[] = [
    'fecha,corredor_id,corredor_nombre,dia_semana,hora,velocidad_promedio_kmh,flujo_vehicular,indice_congestion',
  ];

  for (let d = DIAS; d >= 1; d -= 1) {
    const dia = new Date(fin.getTime() - d * 86_400_000);
    const fecha = dia.toISOString().slice(0, 10);
    const diaSemana = dia.getUTCDay();
    const finDeSemana = diaSemana === 0 || diaSemana === 6;

    for (const c of CORREDORES) {
      for (let hora = 0; hora < 24; hora += 1) {
        const ruido = 0.9 + rand() * 0.2;
        const demanda = Math.min(1, demandaPorHora(hora, finDeSemana) * ruido);
        // Relacion velocidad-demanda tipo BPR: cae fuerte cuando la demanda pasa de 0.7.
        const velocidad = c.velocidadLibre / (1 + 0.15 * (demanda / 0.55) ** 4);
        const flujo = Math.round(c.capacidad * demanda);
        const indice = Math.min(1, Math.max(0, 1 - velocidad / c.velocidadLibre + demanda * 0.25));
        filas.push(
          [
            fecha,
            c.id,
            c.nombre,
            diaSemana,
            hora,
            velocidad.toFixed(1),
            flujo,
            indice.toFixed(2),
          ].join(','),
        );
      }
    }
  }

  const salida = join(__dirname, '..', 'infra', 'minio', 'velocidad_corredor_90d.csv');
  writeFileSync(salida, `${filas.join('\n')}\n`, 'utf8');
  console.log(`Generadas ${filas.length - 1} filas en ${salida}`);
}

main();
