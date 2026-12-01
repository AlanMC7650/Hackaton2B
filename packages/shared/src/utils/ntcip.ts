import { BadRequestError } from '../errors/AppError';

export const NTCIP_MAX_BYTES = 256;

export interface NtcipCompactCommand {
  c: string; // comandoId
  s: string; // semaforoId
  p: 'E' | 'B'; // E=EMERGENCIA, B=BUS_RETRASADO
  a: 'EV' | 'CV'; // EV=EXTENDER_VERDE, CV=CAMBIO_INMEDIATO_VERDE
  d: number; // duracionSegundos
  t: number; // unix epoch seconds
}

export function getUtf8ByteLength(payload: string): number {
  return Buffer.byteLength(payload, 'utf8');
}

export function assertNtcipMaxBytes(payload: string): number {
  const bytes = getUtf8ByteLength(payload);
  if (bytes > NTCIP_MAX_BYTES) {
    throw new BadRequestError(
      `Payload NTCIP excede el limite de ${NTCIP_MAX_BYTES} bytes (${bytes} bytes)`,
      { maxBytes: NTCIP_MAX_BYTES, actualBytes: bytes },
      'NTCIP_PAYLOAD_TOO_LARGE',
    );
  }
  return bytes;
}

export function encodeNtcipCommand(cmd: NtcipCompactCommand): {
  payload: string;
  bytes: number;
} {
  const payload = JSON.stringify(cmd);
  const bytes = assertNtcipMaxBytes(payload);
  return { payload, bytes };
}

export function decodeNtcipCommand(payload: string): NtcipCompactCommand {
  assertNtcipMaxBytes(payload);
  return JSON.parse(payload) as NtcipCompactCommand;
}
