import { PARADAS } from '@urbanflow/shared';

export const PROVEEDORES = ['rolla', 'pedalea'] as const;
export type Proveedor = (typeof PROVEEDORES)[number];

export interface VehiculoProveedor {
  vehiculoId: string;
  proveedor: Proveedor;
  tipo: 'SCOOTER' | 'BICICLETA';
  bateriaPorcentaje: number;
  lat: number;
  lng: number;
  paradaCercanaId: string;
  zona: string;
}

/**
 * Flota fija de 30 vehiculos compartidos (18 scooters de "rolla" y 12 bicicletas de "pedalea"),
 * ubicados junto a las paradas del catalogo. Es la semilla que usa ms-movilidad (HU-08).
 * Los ids que terminan en 9 fallan siempre al desbloquear, para probar la HU-08 CA-03.
 */
function construirFlota(): VehiculoProveedor[] {
  const flota: VehiculoProveedor[] = [];
  for (let i = 0; i < 30; i += 1) {
    const esScooter = i < 18;
    const n = esScooter ? i + 1 : i - 17;
    const parada = PARADAS[(i * 7) % PARADAS.length];
    // Desplazamiento determinista de unos 30-80 m respecto a la parada.
    const dLat = (((i * 37) % 11) - 5) * 0.00012;
    const dLng = (((i * 53) % 13) - 6) * 0.0001;
    flota.push({
      vehiculoId: esScooter ? `SC-${String(n).padStart(3, '0')}` : `BI-${String(n).padStart(3, '0')}`,
      proveedor: esScooter ? 'rolla' : 'pedalea',
      tipo: esScooter ? 'SCOOTER' : 'BICICLETA',
      bateriaPorcentaje: esScooter ? 15 + ((i * 29) % 86) : 100,
      lat: Number((parada.lat + dLat).toFixed(6)),
      lng: Number((parada.lng + dLng).toFixed(6)),
      paradaCercanaId: parada.id,
      zona: parada.zona,
    });
  }
  return flota;
}

const FLOTA = construirFlota();

export class ScooterProviderService {
  listarVehiculos(proveedor?: string): VehiculoProveedor[] {
    if (!proveedor || proveedor === 'todos') return FLOTA;
    return FLOTA.filter((v) => v.proveedor === proveedor.toLowerCase());
  }

  unlockRemote(input: {
    vehiculoId: string;
    proveedor: string;
    ciudadanoId?: string;
    forzarFalla?: boolean;
  }): { ok: boolean; codigoProveedor: string; mensaje: string } {
    const proveedor = input.proveedor.toUpperCase();
    const existe = FLOTA.some((v) => v.vehiculoId === input.vehiculoId);
    if (!existe) {
      return {
        ok: false,
        codigoProveedor: `${proveedor}-ERR-404`,
        mensaje: `El proveedor no reconoce el vehiculo ${input.vehiculoId}`,
      };
    }

    const falla = input.forzarFalla === true || input.vehiculoId.endsWith('9');
    if (falla) {
      return {
        ok: false,
        codigoProveedor: `${proveedor}-ERR-503`,
        mensaje: 'El candado IoT del proveedor no respondio al desbloqueo remoto',
      };
    }

    return {
      ok: true,
      codigoProveedor: `${proveedor}-UNLOCK-${Date.now()}`,
      mensaje: `Vehiculo ${input.vehiculoId} desbloqueado remotamente`,
    };
  }
}
