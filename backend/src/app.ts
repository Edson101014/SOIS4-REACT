import { fileURLToPath } from 'node:url';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { authRouter } from './routes/auth.ts';
import { counterRouter } from './routes/counter.ts';
import { healthRouter } from './routes/health.ts';

const frontendDirectory = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/counter', counterRouter);

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found' });
});

app.use(express.static(frontendDirectory));

const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const type = typeof error === 'object' && error && 'type' in error ? error.type : undefined;

  if (type === 'entity.parse.failed') {
    response.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  if (type === 'entity.too.large') {
    response.status(413).json({ error: 'Request body too large' });
    return;
  }

  console.error(error);
  response.status(500).json({ error: 'Internal server error' });
};

app.use(handleError);
