import { randomUUID } from 'crypto';
import {
  AppError,
  KAFKA_TOPICS,
  KafkaEventProducer,
  type VehiculoCompartidoEventoEvent,
} from '@urbanflow/shared';
import type { VehiculoCompartido } from '../entities/VehiculoCompartido.entity';
import type { FiltroVehiculos, MovilidadRepository } from '../repositories/movilidad.repository';

export class MovilidadService {
  private readonly producer = new KafkaEventProducer('ms-movilidad');
  private readonly simuladorUrl = process.env.SIMULADORES_URL ?? 'http://simuladores:3009';

  constructor(private readonly repository: MovilidadRepository) {}

  private async publicarEventoKafka(
    vehiculo: VehiculoCompartido,
    accion: VehiculoCompartidoEventoEvent['accion'],
    ciudadanoId?: string,
  ): Promise<boolean> {
    try {
      await this.producer.publish(KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO, vehiculo.id, {
        eventId: randomUUID(),
        timestamp: new Date().toISOString(),
        source: 'ms-movilidad',
        vehiculoId: vehiculo.id,
        tipo: vehiculo.tipo,
        proveedor: vehiculo.proveedor,
        accion,
        ciudadanoId,
        bateriaPorcentaje: vehiculo.bateriaPorcentaje,
        zona: vehiculo.zona,
      });
      return true;
    } catch (error) {
      console.warn('[ms-movilidad] Kafka publish warning:', error);
      return false;
    }
  }

  private async solicitarDesbloqueoProveedor(
    vehiculo: VehiculoCompartido,
    ciudadanoId: string,
    forzarFalla = false,
  ): Promise<{
    ok: boolean;
    codigoProveedor: string;
    mensaje: string;
  }> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const response = await fetch(`${this.simuladorUrl}/scooters/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehiculoId: vehiculo.id,
          proveedor: vehiculo.proveedor,
          ciudadanoId,
          forzarFalla,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const body = (await response.json()) as {
          ok?: boolean;
          codigoProveedor?: string;
          mensaje?: string;
        };
        if (typeof body.ok === 'boolean' && body.codigoProveedor) {
          return {
            ok: body.ok,
            codigoProveedor: body.codigoProveedor,
            mensaje: body.mensaje ?? 'Respuesta recibida de ScooterProviderService',
          };
        }
      }
    } catch {
      // Fallback replicando exactamente la logica de ScooterProviderService
    }

    if (forzarFalla) {
      return {
        ok: false,
        codigoProveedor: `${vehiculo.proveedor.toUpperCase()}-ERR-503`,
        mensaje: 'El candado IoT del proveedor no respondio al desbloqueo remoto',
      };
    }

    return {
      ok: true,
      codigoProveedor: `${vehiculo.proveedor.toUpperCase()}-UNLOCK-${Date.now()}`,
      mensaje: `Vehiculo ${vehiculo.codigo} desbloqueado remotamente`,
    };
  }

  async getOverview() {
    const vehiculos = await this.repository.findAll({ limit: 200 });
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
      resumenFlota: {
        total: vehiculos.length,
        disponibles: vehiculos.filter((v) => v.estado === 'DISPONIBLE').length,
        reservados: vehiculos.filter((v) => v.estado === 'RESERVADO').length,
        enUso: vehiculos.filter((v) => v.estado === 'EN_USO').length,
        danados: vehiculos.filter((v) => v.estado === 'DANADO').length,
      },
    };
  }

  async listarVehiculos(filtros: FiltroVehiculos) {
    const items = await this.repository.findAll(filtros);
    return {
      total: items.length,
      items,
    };
  }

  async reservarVehiculo(id: string, ciudadanoId: string, minutosReserva = 10) {
    const vehiculo = await this.repository.reservarConBloqueo(id, ciudadanoId, minutosReserva);
    const kafkaPublicado = await this.publicarEventoKafka(vehiculo, 'RESERVADO', ciudadanoId);

    return {
      mensaje: `Vehiculo ${vehiculo.codigo} reservado por ${minutosReserva} minutos`,
      vehiculo,
      kafkaPublicado,
    };
  }

  async desbloquearVehiculo(id: string, ciudadanoId: string, forzarFalla = false) {
    const previo = await this.repository.findById(id);
    if (!previo) {
      return this.repository.marcarEnUso(id, ciudadanoId);
    }

    const respuestaProveedor = await this.solicitarDesbloqueoProveedor(
      previo,
      ciudadanoId,
      forzarFalla,
    );

    if (!respuestaProveedor.ok) {
      await this.publicarEventoKafka(previo, 'FALLO_DESBLOQUEO', ciudadanoId);
      throw new AppError(
        502,
        respuestaProveedor.codigoProveedor,
        respuestaProveedor.mensaje,
      );
    }

    const vehiculo = await this.repository.marcarEnUso(id, ciudadanoId);
    const kafkaPublicado = await this.publicarEventoKafka(vehiculo, 'DESBLOQUEADO', ciudadanoId);

    return {
      mensaje: respuestaProveedor.mensaje,
      codigoDesbloqueo: respuestaProveedor.codigoProveedor,
      proveedorRespuesta: vehiculo.proveedor,
      vehiculo,
      kafkaPublicado,
    };
  }

  async finalizarViaje(id: string, ciudadanoId: string, zonaDestino?: string) {
    const vehiculo = await this.repository.finalizarViaje(id, zonaDestino);
    const kafkaPublicado = await this.publicarEventoKafka(vehiculo, 'FINALIZADO', ciudadanoId);

    return {
      mensaje: `Viaje finalizado. ${vehiculo.codigo} vuelve a estar disponible`,
      vehiculo,
      kafkaPublicado,
    };
  }

  async reportarDanio(
    id: string,
    ciudadanoId: string,
    categoria: string,
    descripcion: string,
  ) {
    const detalle = `[${categoria}] ${descripcion}`;
    const vehiculo = await this.repository.reportarDanio(id, detalle);
    const kafkaPublicado = await this.publicarEventoKafka(
      vehiculo,
      'DANIO_REPORTADO',
      ciudadanoId,
    );

    return {
      mensaje: `Danio registrado en ${vehiculo.codigo}. Vehiculo retirado de disponibilidad`,
      vehiculo,
      kafkaPublicado,
    };
  }

  async repararVehiculo(id: string) {
    const vehiculo = await this.repository.repararVehiculo(id);
    return {
      mensaje: `Vehiculo ${vehiculo.codigo} reparado y reincorporado a la flota`,
      vehiculo,
    };
  }
}
