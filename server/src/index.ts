import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = createApp({ config });

const server = app.listen(config.port, () => {
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'server_started',
      port: config.port,
      clientOrigins: config.clientOrigins,
    }),
  );
});

const shutdown = (signal: string) => {
  console.log(JSON.stringify({ level: 'info', event: 'server_stopping', signal }));

  server.close(() => {
    process.exit(0);
  });

  // Never hang forever on open connections.
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
