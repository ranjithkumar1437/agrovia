import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { UserStore } from './auth/userStore.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Ignore malformed or unreadable .env
  }
}

const PORT = Number(process.env.PORT ?? 4000);
const rawOrigins = process.env.CORS_ORIGIN?.trim();
const corsOrigin = rawOrigins
  ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
  : undefined;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authStorePath = path.resolve(__dirname, '../../data/auth-users.local.json');

const app = createApp({
  corsOrigin,
  auth: {
    userStore: new UserStore(authStorePath),
  },
});

app.listen(PORT, () => {
  console.info(`AGROVIA server listening on http://localhost:${PORT}`);
});
