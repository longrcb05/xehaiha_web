import { app } from './app.js';
import { ENV } from './config/env.js';

app.listen(ENV.port, () => {
  console.log(`Hai Ha Limousine API listening on http://localhost:${ENV.port}`);
});
