export class ScooterProviderService {
  unlockRemote(input: {
    vehiculoId: string;
    proveedor: string;
    ciudadanoId: string;
    forzarFalla?: boolean;
  }): { ok: boolean; codigoProveedor: string; mensaje: string } {
    const failed = input.forzarFalla ?? Math.random() < 0.1;
    if (failed) {
      return {
        ok: false,
        codigoProveedor: `${input.proveedor.toUpperCase()}-ERR-503`,
        mensaje: 'El candado IoT del proveedor no respondio al desbloqueo remoto',
      };
    }

    return {
      ok: true,
      codigoProveedor: `${input.proveedor.toUpperCase()}-UNLOCK-${Date.now()}`,
      mensaje: `Vehiculo ${input.vehiculoId} desbloqueado remotamente`,
    };
  }
}
