import { randomUUID } from 'node:crypto';
import { AppError, ConflictError, KAFKA_TOPICS } from '@urbanflow/shared';
import type { PagosRepository, Tarifa } from '../repositories/pagos.repository';
import type { ModoTarifa, Recarga, TarifaNueva, Viaje } from '../schemas/pagos.schema';

export function calcularTramos(tramos: Viaje['tramos'], tarifas: Tarifa[]) {
  const configuradas = new Map(tarifas.map((tarifa) => [tarifa.modo, tarifa]));
  function obtener(modo: ModoTarifa) {
    const tarifa = configuradas.get(modo);
    if (!tarifa) throw new AppError(503, 'TARIFA_NO_DISPONIBLE', 'Falta una tarifa vigente');
    return tarifa;
  }
  return tramos.map((tramo, i) => {
    const tarifa = obtener(tramo.modo);
    const previo = tramos[i - 1];
    const aplica = previo && previo.modo !== tramo.modo && tramo.minutos - previo.minutos <= 60;
    return {
      ...tramo,
      tarifaId: tarifa.id,
      centavos: tarifa.centavos,
      descuento: aplica ? Math.min(tarifa.centavos, obtener('TRANSBORDO').centavos) : 0,
    };
  });
}

export class PagosService {
  constructor(private readonly repo: PagosRepository) {}

  async getOverview() {
    return { service: 'ms-pagos', hu: 'HU-05', owner: 'I3', status: 'ok', ready: true };
  }

  wallet(ciudadano: string) { return this.repo.wallet(ciudadano); }
  tarifas() { return this.repo.tarifas(); }
  historial() { return this.repo.historial(); }

  recargar(ciudadano: string, input: Recarga) {
    return this.repo.transaction(async (db) => {
      const saldo = await this.repo.lockWallet(db, ciudadano);
      const anterior = await this.repo.prior(db, input.id, ciudadano, 'RECARGA', input);
      if (anterior) return anterior;
      if (saldo + input.centavos > 2_000_000_000) throw new ConflictError('El monedero superaría el saldo máximo');
      return this.repo.movimiento(db, {
        ...input, ciudadano, tipo: 'RECARGA', saldo: saldo + input.centavos, solicitud: input,
      });
    });
  }

  cobrar(ciudadano: string, input: Viaje) {
    return this.repo.transaction(async (db) => {
      const saldo = await this.repo.lockWallet(db, ciudadano);
      const anterior = await this.repo.prior(db, input.id, ciudadano, 'VIAJE', input);
      if (anterior) {
        const [viaje] = await db.query('SELECT descuento FROM viajes WHERE id=$1', [input.id]);
        return { ...anterior, descuento: viaje.descuento };
      }
      const tramos = calcularTramos(input.tramos, await this.repo.tarifas(db));
      const descuento = tramos.reduce((total, tramo) => total + tramo.descuento, 0);
      const centavos = tramos.reduce((total, tramo) => total + tramo.centavos, 0) - descuento;
      if (centavos > saldo) throw new AppError(409, 'SALDO_INSUFICIENTE', 'Saldo insuficiente para pagar el viaje');
      const movimiento = await this.repo.movimiento(db, {
        id: input.id, ciudadano, tipo: 'VIAJE', centavos, saldo: saldo - centavos, solicitud: input,
      });
      await db.query('INSERT INTO viajes(id,medio,descuento) VALUES ($1,$2,$3)', [input.id, input.medio, descuento]);
      for (const [posicion, tramo] of tramos.entries()) {
        await db.query(`
          INSERT INTO tramos(viaje_id,posicion,modo,minutos,tarifa_id,centavos,descuento)
          VALUES ($1,$2,$3,$4,$5,$6,$7)
        `, [input.id, posicion, tramo.modo, tramo.minutos, tramo.tarifaId, tramo.centavos, tramo.descuento]);
      }
      await this.repo.encolar(db, KAFKA_TOPICS.VIAJE_PAGADO, input.id, {
        eventId: input.id, source: 'ms-pagos', timestamp: new Date().toISOString(),
        viajeId: input.id, ciudadanoId: ciudadano, medioPago: input.medio,
        modos: tramos.map((tramo) => tramo.modo), corredorId: input.corredorId,
        montoTotal: centavos / 100, descuentoTransbordo: descuento / 100,
        co2EvitadoGramos: input.co2EvitadoGramos,
      });
      return { ...movimiento, descuento };
    });
  }

  cambiarTarifa(usuario: string, input: TarifaNueva) {
    return this.repo.transaction(async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 6))', [input.modo]);
      const [anterior]: Tarifa[] = await db.query(
        'SELECT * FROM tarifas WHERE modo=$1 ORDER BY version DESC LIMIT 1', [input.modo],
      );
      if (anterior.centavos === input.centavos) throw new ConflictError('La tarifa ya tiene ese valor');
      const [nueva]: Tarifa[] = await db.query(`
        INSERT INTO tarifas(modo,version,centavos,vigente_desde,cambiado_por,motivo)
        VALUES ($1,$2,$3,clock_timestamp(),$4,$5) RETURNING *
      `, [input.modo, anterior.version + 1, input.centavos, usuario, input.motivo ?? null]);
      const fecha = nueva.vigente_desde.toISOString();
      await this.repo.encolar(db, KAFKA_TOPICS.TARIFA_CAMBIADA, input.modo, {
        eventId: randomUUID(), source: 'ms-pagos', timestamp: fecha, tarifaId: nueva.id,
        version: nueva.version, modo: nueva.modo, valorAnterior: anterior.centavos / 100,
        valorNuevo: nueva.centavos / 100, vigenteDesde: fecha, cambiadoPor: usuario, motivo: input.motivo,
      });
      return nueva;
    });
  }
}
