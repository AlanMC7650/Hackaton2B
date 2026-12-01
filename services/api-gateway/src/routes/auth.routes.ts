import express, { Router } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { UnauthorizedError, validate } from '@urbanflow/shared';
import { JWT_EXPIRES_IN, JWT_SECRET, SEED_USERS } from '../config/services';
import { verifyJwt } from '../middleware/jwtAuth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export const authRouter = Router();

authRouter.use(express.json());

authRouter.get('/demo-users', (_req, res) => {
  res.json({
    users: SEED_USERS.map(({ password: _p, ...safe }) => safe),
  });
});

authRouter.post('/login', validate({ body: loginSchema }), (req, res, next) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const found = SEED_USERS.find(
    (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password,
  );

  if (!found) {
    next(new UnauthorizedError('Credenciales invalidas'));
    return;
  }

  const token = jwt.sign(
    {
      sub: found.id,
      email: found.email,
      nombre: found.nombre,
      rol: found.rol,
      vehiculoAsignadoId: found.vehiculoAsignadoId,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN } as SignOptions,
  );

  res.json({
    token,
    user: {
      id: found.id,
      email: found.email,
      nombre: found.nombre,
      rol: found.rol,
      vehiculoAsignadoId: found.vehiculoAsignadoId,
    },
  });
});

authRouter.get('/me', verifyJwt, (req, res) => {
  res.json({ user: req.user });
});
