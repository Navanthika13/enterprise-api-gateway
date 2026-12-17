import './config/env';
import { createClient } from 'redis';
import { AppDataSource } from './config/data-source';
import { logger } from './config/logger';
import { createApp } from './app';

async function start(): Promise<void> {
  if (process.env.NODE_ENV === 'production' &&
      (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters in production');
  }

  let redisClient: ReturnType<typeof createClient> | undefined;
  if (process.env.REDIS_URL) {
    redisClient = createClient({ url: process.env.REDIS_URL, socket: { connectTimeout: 2500 } });
    redisClient.on('error', (error) => logger.warn('redis_connection_error', { message: error.message }));
    const connectionAttempt = redisClient.connect().then(() => true).catch(() => false);
    let timeout: NodeJS.Timeout | undefined;
    const connected = await Promise.race([
      connectionAttempt,
      new Promise<boolean>((resolve) => {
        timeout = setTimeout(() => resolve(false), 2500);
      }),
    ]);
    if (timeout) clearTimeout(timeout);
    if (!connected) logger.warn('redis_unavailable_starting_with_fallback');
  }

  if (!process.env.DATABASE_URL) {
    logger.warn('postgres_not_configured_starting_degraded');
  } else {
    try {
      await AppDataSource.initialize();
      logger.info('postgres_connected');
    } catch (error) {
      logger.error('postgres_unavailable_starting_degraded', {
        message: error instanceof Error ? error.message : 'Unknown database connection error',
      });
    }
  }

  const app = createApp({ redis: redisClient });
  const port = Number(process.env.PORT || 4000);
  const server = app.listen(port, () => logger.info('gateway_listening', { port }));

  const shutdown = async () => {
    server.close();
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
    if (redisClient?.isOpen) await redisClient.quit();
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void start().catch((error) => {
  logger.error('gateway_start_failed', { error });
  process.exitCode = 1;
});
