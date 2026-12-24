import { app } from './app.js';
import { ENV } from './config/env.js';
import { readDb } from './store/jsonStore.js';

app.listen(ENV.port, () => {
  console.log(`Hai Ha Limousine API listening on http://localhost:${ENV.port}`);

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
