import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import studentsRouter from './routes/students.ts';
import { getStoreHealth, initializeStore } from './store/studentStore.ts';
import type { HealthResponse } from '../src/types/student.ts';

const isProduction =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

// Use port 3000 in development (AI Studio preview) and 10000 in production (local VS Code default).
const PORT = Number(process.env.PORT) || (isProduction ? 10000 : 3000);
const HOST = '0.0.0.0';

async function startServer(): Promise<void> {
  await initializeStore();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept'],
    }),
  );

  app.use(express.json({ limit: '2mb' }));

  // Handle malformed JSON request bodies cleanly
  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: Request,
      res: Response,
      next: NextFunction,
    ) => {
      if (err.type === 'entity.parse.failed') {
        res.status(400).json({
          error: 'INVALID_JSON',
          message: 'Request body contains malformed JSON.',
        });
        return;
      }
      if (err.type === 'entity.too.large') {
        res.status(413).json({
          error: 'PAYLOAD_TOO_LARGE',
          message: 'JSON payload exceeds the 2 MB limit.',
        });
        return;
      }
      next(err);
    },
  );

  app.get('/api/health', async (req: Request, res: Response) => {
    if (req.query.retry === 'true') {
      await initializeStore();
    }

    const db = getStoreHealth();
    const payload: HealthResponse = {
      ok: db.connected,
      service: 'Student Records API',
      timestamp: new Date().toISOString(),
      database: db,
    };

    res.status(db.connected ? 200 : 503).json(payload);
  });

  app.use('/api/students', studentsRouter);

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'ENDPOINT_NOT_FOUND',
      message: 'The requested API endpoint does not exist.',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distPath, 'index.html');

    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }

    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api')) {
        res.status(404).json({ error: 'ENDPOINT_NOT_FOUND' });
        return;
      }
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Frontend build not found. Run `npm run build` first.');
      }
    });
  }

  // Final error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: isProduction ? 'An unexpected server error occurred.' : err.message,
    });
  });

  app.listen(PORT, HOST, () => {
    console.log(
      `Student Records server listening at http://localhost:${PORT} (${isProduction ? 'production' : 'development'})`,
    );
  });
}

void startServer();
