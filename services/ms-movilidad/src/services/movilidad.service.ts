import crypto from 'node:crypto';
import {
  AppError,
  KAFKA_TOPICS,
  type KafkaEventProducer,
  type VehiculoCompartidoEventoEvent,
} from '@urbanflow/shared';
import type { SeveridadDanio, TipoDanio } from '../entities/ReporteDanio.entity';
import type { VehiculoCompartido } from '../entities/VehiculoCompartido.entity';
import type {
  MovilidadRepository,
  VehiculosFilter,
} from '../repositories/movilidad.repository';

export const RESERVA_TTL_MINUTES = 10;

interface ScooterUnlockProviderResponse {
  ok: boolean;
  codigoProveedor?: string;
  mensaje?: string;
}

export class MovilidadService {
  private readonly simuladoresUrl: string;
  private sweeperTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly repository: MovilidadRepository,
    private readonly producer: KafkaEventProducer,
    simuladoresUrl = process.env.SIMULADORES_URL ?? 'http://localhost:3010',
  ) {
    this.simuladoresUrl = simuladoresUrl.replace(/\/+$/, '');
  }

  startExpirationSweeper(intervalMs = 30_000): void {
    if (this.sweeperTimer) return;
    this.sweeperTimer = setInterval(() => {
      void this.repository.expireStaleReservations().catch((err) => {
        console.error('[ms-movilidad] Error expirando reservas vencidas:', err);
      });
    }, intervalMs);
  }

  async getOverview() {
    await this.repository.expireStaleReservations();
    const vehiculos = await this.repository.findVehiculos();
    return {
      service: 'ms-movilidad',
      hu: 'HU-08',
      owner: 'I4',
      mvp: 'MVP 2',
      dbType: 'postgres',
      dbName: 'urbanflow_movilidad',
      description:
        'Scooters y bicicletas compartidas: disponibilidad, reserva 10 min con bloqueo de fila, desbloqueo remoto y reportes de danio',
      ready: true,
      reservaTtlMinutes: RESERVA_TTL_MINUTES,
      totalVehiculos: vehiculos.length,
      disponibles: vehiculos.filter((v) => v.estado === 'DISPONIBLE').length,
      reservados: vehiculos.filter((v) => v.estado === 'RESERVADO').length,
      enUso: vehiculos.filter((v) => v.estado === 'EN_USO').length,
      danados: vehiculos.filter((v) => v.estado === 'DANADO').length,
    };
  }

  async listVehiculos(filter: VehiculosFilter) {
    await this.repository.expireStaleReservations();
    const vehiculos = await this.repository.findVehiculos(filter);
    return {
      resumen: {
        total: vehiculos.length,
        disponibles: vehiculos.filter((v) => v.estado === 'DISPONIBLE').length,
        reservados: vehiculos.filter((v) => v.estado === 'RESERVADO').length,
        enUso: vehiculos.filter((v) => v.estado === 'EN_USO').length,
        danados: vehiculos.filter((v) => v.estado === 'DANADO').length,
        scooters: vehiculos.filter((v) => v.tipo === 'SCOOTER').length,
        bicicletas: vehiculos.filter((v) => v.tipo === 'BICICLETA').length,
      },
      vehiculos,
    };
  }

  async listReservas(actorId: string, isOperador: boolean) {
    await this.repository.expireStaleReservations();
    const reservas = await this.repository.findReservasByUser(isOperador ? undefined : actorId);
    return {
      total: reservas.length,
      reservas,
    };
  }

  async listReportesDanio() {
    const reportes = await this.repository.findReportesDanio(30);
    return {
      total: reportes.length,
      reportes,
    };
  }

  async createReserva(vehiculoId: string, ciudadanoId: string) {
    const { reserva, vehiculo } = await this.repository.reserveVehicleWithRowLock(
      vehiculoId,
      ciudadanoId,
      RESERVA_TTL_MINUTES,
    );

    await this.publishVehiculoEvento(vehiculo, 'RESERVADO', ciudadanoId);

    return {
      message: `Vehiculo ${vehiculo.id} reservado por ${RESERVA_TTL_MINUTES} minutos`,
      reserva,
    };
  }

  async unlockReserva(
    reservaId: string,
    actorId: string,
    isOperador: boolean,
    forzarFalla?: boolean,
  ) {
    const { reserva, vehiculo } = await this.repository.validateReservaForUnlock(
      reservaId,
      actorId,
      isOperador,
    );

    const providerResult = await this.callRemoteUnlockProvider({
      vehiculoId: vehiculo.id,
      proveedor: vehiculo.proveedor,
      ciudadanoId: reserva.ciudadanoId,
      forzarFalla,
    });

    if (!providerResult.ok) {
      const errorMsg =
        providerResult.mensaje ??
        'El proveedor remoto no pudo desbloquear el vehiculo. La reserva permanece ACTIVA.';
      await this.repository.recordUnlockFailure(reserva.id, errorMsg);
      await this.publishVehiculoEvento(vehiculo, 'FALLO_DESBLOQUEO', reserva.ciudadanoId);

      throw new AppError(502, 'UNLOCK_PROVIDER_FAILED', errorMsg, {
        reservaId: reserva.id,
        vehiculoId: vehiculo.id,
        reservaPermaneceActiva: true,
        expiraEn: reserva.expiraEn.toISOString(),
        codigoProveedor: providerResult.codigoProveedor ?? null,
      });
    }

    const updated = await this.repository.markReservaUnlocked(
      reserva.id,
      providerResult.codigoProveedor ?? `${vehiculo.proveedor.toUpperCase()}-OK`,
    );

    await this.publishVehiculoEvento(updated.vehiculo, 'DESBLOQUEADO', reserva.ciudadanoId);

    return {
      message:
        providerResult.mensaje ?? `Vehiculo ${vehiculo.id} desbloqueado remotamente con exito`,
      codigoProveedor: updated.reserva.codigoProveedor,
      reserva: updated.reserva,
    };
  }

  async finishReserva(reservaId: string, actorId: string, isOperador: boolean) {
    const { reserva, vehiculo } = await this.repository.finishReserva(
      reservaId,
      actorId,
      isOperador,
    );

    await this.publishVehiculoEvento(vehiculo, 'FINALIZADO', reserva.ciudadanoId);

    return {
      message: `Uso del vehiculo ${vehiculo.id} finalizado. Vehiculo nuevamente disponible.`,
      reserva,
    };
  }

  async cancelReserva(reservaId: string, actorId: string, isOperador: boolean) {
    const { reserva, vehiculo } = await this.repository.cancelReserva(
      reservaId,
      actorId,
      isOperador,
    );

    await this.publishVehiculoEvento(vehiculo, 'FINALIZADO', reserva.ciudadanoId);

    return {
      message: `Reserva del vehiculo ${vehiculo.id} cancelada.`,
      reserva,
    };
  }

  async reportDamage(input: {
    vehiculoId: string;
    ciudadanoId: string;
    tipoDanio: TipoDanio;
    severidad: SeveridadDanio;
    descripcion: string;
  }) {
    const { reporte, vehiculo } = await this.repository.createDamageReportWithLock(input);

    await this.publishVehiculoEvento(vehiculo, 'DANIO_REPORTADO', input.ciudadanoId);

    return {
      message: `Danio reportado. Vehiculo ${vehiculo.id} retirado de disponibilidad.`,
      reporte,
      vehiculo,
    };
  }

  async restoreVehicle(vehiculoId: string, operadorId: string) {
    const vehiculo = await this.repository.restoreDamagedVehicle(vehiculoId);
    await this.publishVehiculoEvento(vehiculo, 'FINALIZADO', operadorId);
    return {
      message: `Vehiculo ${vehiculo.id} reparado y nuevamente DISPONIBLE`,
      vehiculo,
    };
  }

  private async callRemoteUnlockProvider(payload: {
    vehiculoId: string;
    proveedor: string;
    ciudadanoId: string;
    forzarFalla?: boolean;
  }): Promise<ScooterUnlockProviderResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(`${this.simuladoresUrl}/proveedores/scooters/desbloquear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => ({}))) as ScooterUnlockProviderResponse;
      return {
        ok: response.ok && Boolean(body.ok),
        codigoProveedor: body.codigoProveedor,
        mensaje: body.mensaje,
      };
    } catch (error) {
      return {
        ok: false,
        codigoProveedor: `${payload.proveedor.toUpperCase()}-ERR-TIMEOUT`,
        mensaje:
          error instanceof Error
            ? `No se pudo contactar al proveedor IoT (${error.message}). La reserva sigue activa.`
            : 'Error de comunicacion con el proveedor IoT. La reserva sigue activa.',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  private async publishVehiculoEvento(
    vehiculo: VehiculoCompartido,
    accion: VehiculoCompartidoEventoEvent['accion'],
    ciudadanoId?: string,
  ): Promise<void> {
    const event: VehiculoCompartidoEventoEvent = {
      eventId: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      source: 'ms-movilidad',
      vehiculoId: vehiculo.id,
      tipo: vehiculo.tipo,
      proveedor: vehiculo.proveedor,
      accion,
      ciudadanoId,
      bateriaPorcentaje: vehiculo.bateriaPorcentaje,
      zona: vehiculo.zona,
    };

    try {
      await this.producer.publish(
        KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO,
        vehiculo.id,
        event,
      );
    } catch (error) {
      console.error(
        `[ms-movilidad] Error publicando ${KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO}:`,
        error,
      );
    }
  }
}
