import type { RequestHandler } from 'express';

export const requireJson: RequestHandler = (request, response, next) => {
  if (request.get('Sec-Fetch-Site') === 'cross-site') {
    response.status(403).json({ error: 'This request must come from SOIS4.' });
    return;
  }

  if (!request.is('application/json')) {
    response.status(415).json({ error: 'Send the request as JSON.' });
    return;
  }

  next();
};
