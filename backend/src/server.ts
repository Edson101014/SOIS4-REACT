import { app } from './app.ts';
import { config } from './config/env.ts';
import { db } from './db/pool.ts';

const server = app.listen(config.port, config.host, () => {
  console.info('SOIS4 API listening on http://' + config.host + ':' + config.port);
});

server.once('error', (error) => {
  console.error('Could not start the API', error.message);
  process.exitCode = 1;
});

function shutdown() {
  const timeout = setTimeout(() => process.exit(1), 10_000);
  timeout.unref();

  server.close(async (error) => {
    try {
      await db.end();
      clearTimeout(timeout);
      if (error) {
        console.error('Could not close the HTTP server', error.message);
        process.exitCode = 1;
      }
    } catch (closeError) {
      const message = closeError instanceof Error ? closeError.message : String(closeError);
      console.error('Could not close the database pool', message);
      process.exitCode = 1;
    }
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
