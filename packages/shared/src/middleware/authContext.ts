import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import { USER_ROLES, type AuthUser, type UserRole } from '../types/roles';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function extractAuthContext(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const userId = req.header('x-user-id');
  const rawRol = req.header('x-user-rol');

  if (userId && rawRol && USER_ROLES.includes(rawRol as UserRole)) {
    req.user = {
      userId,
      rol: rawRol as UserRole,
    };
  }
  next();
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new UnauthorizedError('Falta contexto de usuario autenticado'));
    return;
  }
  next();
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Falta contexto de usuario autenticado'));
      return;
    }
    if (!allowedRoles.includes(req.user.rol)) {
      next(
        new ForbiddenError(
          `Rol ${req.user.rol} no autorizado. Se requiere: ${allowedRoles.join(', ')}`,
        ),
      );
      return;
    }
    next();
  };
}
