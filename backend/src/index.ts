import { app } from './app.js';
import { ENV } from './config/env.js';
import { readDb } from './store/jsonStore.js';

// Guard against unexpected unhandled errors terminating the local server
process.on('uncaughtException', (err) => {
  console.error('[Backend UncaughtException]', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Backend UnhandledRejection]', reason);
});

const server = app.listen(ENV.port, '0.0.0.0', () => {
  console.log(`Hai Ha Limousine API listening on http://127.0.0.1:${ENV.port}`);

  // Periodic 30-second sweep to auto-expire overdue unpaid payment holds
  const sweepTimer = setInterval(() => {
    try {
      readDb();
    } catch {
      // ignore transient filesystem read errors
    }
  }, 30_000);
  sweepTimer.unref();
});

// Keep-alive timeouts tuned higher than Vite / reverse-proxy defaults to prevent ECONNRESET
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

const shutdown = () => {
  server.close(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
