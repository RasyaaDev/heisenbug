import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { checkDbHealth, pool } from './db/pool.js';
import { createApp } from './app.js';
import { getDummyPasswordHash } from './utils/crypto.js';

async function bootstrap(): Promise<void> {
  const dbReady = await checkDbHealth();
  if (!dbReady) {
    logger.fatal('Unable to connect to PostgreSQL on startup');
    process.exit(1);
  }

  await getDummyPasswordHash();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'Heisenbug Auth API listening');
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');

    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error({ err: closeErr.message }, 'Error closing HTTP server');
      }
      try {
        await pool.end();
        logger.info('PostgreSQL pool closed');
        process.exit(closeErr ? 1 : 0);
      } catch (poolErr) {
        logger.error(
          { err: poolErr instanceof Error ? poolErr.message : String(poolErr) },
          'Error closing PostgreSQL pool',
        );
        process.exit(1);
      }
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err: unknown) => {
  logger.fatal(
    { err: err instanceof Error ? err.message : String(err) },
    'Fatal startup error',
  );
  process.exit(1);
});
