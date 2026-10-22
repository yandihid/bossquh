// Cloud Run FinOps: min-instances=0, max-instances=2, memory=512Mi, cpu=1, timeout=30s
// Deploy: gcloud run deploy bossquh-api --min-instances=0 --max-instances=2 --memory=512Mi --cpu=1 --timeout=30s --platform=managed --allow-unauthenticated

import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';

import generateLinkRouter from './routes/generateLink';
import verifyLinkRouter from './routes/verifyLink';
import customerActionRouter from './routes/customerAction';
import quotationsRouter from './routes/quotations';
import customersRouter from './routes/customers';
import usersRouter from './routes/users';
import settingsRouter from './routes/settings';
import { authMiddleware } from './middleware/authMiddleware';
import { defenseInDepthSecurityMiddleware } from './middleware/securityMiddleware';
const app = express();

// ─── Security ────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(defenseInDepthSecurityMiddleware);

// ─── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map(s => s.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server (no origin) and whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS policy: origin "${origin}" not allowed.`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ─── Logging ──────────────────────────────────────────────────────────────────
app.use(morgan('combined'));

// ─── Body Parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));

// ─── Health Check ─────────────────────────────────────────────────────────────
const healthHandler = (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'bossquh-api',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
};

app.get('/health', healthHandler);

// ─── Routes ───────────────────────────────────────────────────────────────────
const apiRouter = express.Router();
apiRouter.get('/health', healthHandler);

// POST /generate-link — internal auth required
apiRouter.use('/generate-link', authMiddleware, generateLinkRouter);

// GET /verify-link/:token — public
apiRouter.use('/verify-link', verifyLinkRouter);

// POST /customer-action/:token — public (token-validated)
apiRouter.use('/customer-action', customerActionRouter);

// Internal Auth Protected REST Endpoints
apiRouter.use('/quotations', authMiddleware, quotationsRouter);
apiRouter.use('/customers', authMiddleware, customersRouter);
apiRouter.use('/users', authMiddleware, usersRouter);
apiRouter.use('/settings', settingsRouter);

// Mount router under both '/api' (for production Firebase hosting rewrites) and '/' (for direct local dev calls)
app.use('/api', apiRouter);
app.use('/', apiRouter);

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: 'Endpoint tidak ditemukan.',
    details: {},
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[GlobalErrorHandler]', err);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: err.message || 'Internal server error.',
    details: {},
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? '8080', 10);
app.listen(PORT, () => {
  console.log(`[bossquh-api] Listening on port ${PORT}`);
});

export default app;
