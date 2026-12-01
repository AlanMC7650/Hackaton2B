import cors from 'cors';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { errorHandler } from '@urbanflow/shared';
import { SERVICE_TARGETS } from './config/services';
import { verifyJwt } from './middleware/jwtAuth';
import { authRouter } from './routes/auth.routes';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? '*',
    credentials: true,
  }),
);

app.get('/health', (_req, res) => {
  res.json({
    service: 'api-gateway',
    status: 'ok',
    timestamp: new Date().toISOString(),
    routes: SERVICE_TARGETS.map((s) => ({ prefix: s.prefix, target: s.target })),
  });
});

app.use('/api/auth', authRouter);

for (const svc of SERVICE_TARGETS) {
  app.use(
    svc.prefix,
    verifyJwt,
    createProxyMiddleware({
      target: svc.target,
      changeOrigin: true,
      pathRewrite: (path) => (path.startsWith('/') ? path : `/${path}`),
      on: {
        proxyReq: (proxyReq, req) => {
          const expressReq = req as express.Request;
          if (expressReq.user) {
            proxyReq.setHeader('X-User-Id', expressReq.user.userId);
            proxyReq.setHeader('X-User-Rol', expressReq.user.rol);
          }
        },
        error: (err, _req, res) => {
          console.error(`[Gateway Proxy Error][${svc.prefix}]`, err.message);
          if ('headersSent' in res && !res.headersSent) {
            (res as express.Response).status(502).json({
              code: 'SERVICE_UNAVAILABLE',
              message: `Servicio temporalmente no disponible (${svc.prefix})`,
              details: { target: svc.target },
            });
          }
        },
      },
    }),
  );
}

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[api-gateway] Listening on port ${PORT}`);
});
