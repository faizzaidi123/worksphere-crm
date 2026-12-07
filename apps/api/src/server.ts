import http from 'http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initSocketServer } from './sockets/socketServer.js';
import { logger } from './utils/logger.js';
import { seedDemoEnvironment } from './utils/seedDemo.js';

async function bootstrap() {
  try {
    await connectDatabase();

    if (env.AUTO_SEED_DEMO && env.NODE_ENV !== 'test') {
      await seedDemoEnvironment(false);
    }

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.listen(env.PORT, () => {
      logger.info(`WorkSphere API Server listening on http://localhost:${env.PORT}`, {
        environment: env.NODE_ENV,
        docsUrl: `http://localhost:${env.PORT}/api/v1/docs`,
      });
    });

    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}; shutting down gracefully...`);
      httpServer.close(async () => {
        await disconnectDatabase();
        logger.info('Graceful shutdown complete');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    logger.error('Failed to bootstrap WorkSphere API Server', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
}

bootstrap();
