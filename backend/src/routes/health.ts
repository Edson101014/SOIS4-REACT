import { Router } from 'express';
import { db } from '../db/pool.ts';

export const healthRouter = Router();

healthRouter.get('/', (_request, response) => {
  response.set('Cache-Control', 'no-store').json({ status: 'ok' });
});

healthRouter.get('/ready', async (_request, response) => {
  response.set('Cache-Control', 'no-store');

  try {
    await db.query({ sql: 'SELECT 1', timeout: 3000 });
    response.json({ status: 'ready', database: 'up' });
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error
      ? error.code
      : 'Unknown database error';
    console.warn('Database health check failed', code);
    response.status(503).json({ status: 'unavailable', database: 'down' });
  }
});
