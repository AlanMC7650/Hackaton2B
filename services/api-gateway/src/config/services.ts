import type { UserRole } from '@urbanflow/shared';

export interface SeedUser {
  id: string;
  email: string;
  password: string;
  nombre: string;
  rol: UserRole;
  vehiculoAsignadoId?: string;
}

export const SEED_USERS: SeedUser[] = [
  {
    id: 'usr-ciudadano-01',
    email: 'ciudadano@urbanflow.bo',
    password: 'password123',
    nombre: 'Camila Rojas',
    rol: 'CIUDADANO',
  },
  {
    id: 'usr-conductor-01',
    email: 'conductor@urbanflow.bo',
    password: 'password123',
    nombre: 'Carlos Mamani',
    rol: 'CONDUCTOR',
    vehiculoAsignadoId: 'BUS-01',
  },
  {
    id: 'usr-operador-01',
    email: 'operador@urbanflow.bo',
    password: 'password123',
    nombre: 'Valeria Quispe',
    rol: 'OPERADOR',
  },
  {
    id: 'usr-analista-01',
    email: 'analista@urbanflow.bo',
    password: 'password123',
    nombre: 'Diego Flores',
    rol: 'ANALISTA',
  },
  {
    id: 'usr-auditor-01',
    email: 'auditor@urbanflow.bo',
    password: 'password123',
    nombre: 'Elena Vargas',
    rol: 'AUDITOR',
  },
];

export const SERVICE_TARGETS = [
  { prefix: '/api/telemetria', target: process.env.MS_TELEMETRIA_URL ?? 'http://localhost:3001' },
  { prefix: '/api/rutas', target: process.env.MS_RUTAS_URL ?? 'http://localhost:3002' },
  { prefix: '/api/pagos', target: process.env.MS_PAGOS_URL ?? 'http://localhost:3003' },
  { prefix: '/api/auditoria', target: process.env.MS_AUDITORIA_URL ?? 'http://localhost:3004' },
  { prefix: '/api/semaforos', target: process.env.MS_SEMAFOROS_URL ?? 'http://localhost:3005' },
  { prefix: '/api/movilidad', target: process.env.MS_MOVILIDAD_URL ?? 'http://localhost:3006' },
  { prefix: '/api/congestion', target: process.env.MS_CONGESTION_URL ?? 'http://localhost:3007' },
  { prefix: '/api/notificaciones', target: process.env.MS_NOTIFICACIONES_URL ?? 'http://localhost:3008' },
  { prefix: '/api/analitica', target: process.env.MS_ANALITICA_URL ?? 'http://localhost:3009' },
  { prefix: '/api/simuladores', target: process.env.SIMULADORES_URL ?? 'http://localhost:3010' },
] as const;

export const JWT_SECRET =
  process.env.JWT_SECRET ?? 'urbanflow-hackathon-2026-super-secret-key';
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '8h';
