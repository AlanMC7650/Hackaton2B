import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, type UserRole } from '@urbanflow/shared';
import { JWT_SECRET } from '../config/services';

export interface JwtPayload {
  sub: string;
  email: string;
  nombre: string;
  rol: UserRole;
  vehiculoAsignadoId?: string;
}

export function verifyJwt(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization');
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;

  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (queryToken) {
    token = queryToken;
  }

  if (!token) {
    next(new UnauthorizedError('Token JWT requerido'));
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.user = {
      userId: decoded.sub,
      rol: decoded.rol,
      email: decoded.email,
      nombre: decoded.nombre,
    };
    req.headers['x-user-id'] = decoded.sub;
    req.headers['x-user-rol'] = decoded.rol;
    next();
  } catch {
    next(new UnauthorizedError('Token JWT invalido o expirado'));
  }
}
