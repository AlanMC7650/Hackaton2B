export type UserRole =
  | 'CIUDADANO'
  | 'CONDUCTOR'
  | 'OPERADOR'
  | 'ANALISTA'
  | 'AUDITOR';

export const USER_ROLES: readonly UserRole[] = [
  'CIUDADANO',
  'CONDUCTOR',
  'OPERADOR',
  'ANALISTA',
  'AUDITOR',
] as const;

export interface AuthUser {
  userId: string;
  rol: UserRole;
  email?: string;
  nombre?: string;
}
