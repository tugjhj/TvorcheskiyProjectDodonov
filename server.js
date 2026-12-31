import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import dotenv from 'dotenv';
import { createApp } from './app.js';

const config = join(import.meta.dirname, '.env');
if (!process.env.ADMIN_PASSWORD && !existsSync(config)) {
  const password = randomBytes(18).toString('base64url');
  writeFileSync(config, 'ADMIN_PASSWORD=' + password + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Пароль для входа в /admin создан в файле .env.');
}
dotenv.config({ path: config, quiet: true });

const app = createApp({
  password: process.env.ADMIN_PASSWORD,
  dataDir: process.env.DATA_DIR,
  behindProxy: process.env.TRUST_PROXY === '1'
});
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST || '0.0.0.0';
const server = app.listen(port, host, () => {
  console.log('Студия «Лютик» доступна на порту ' + server.address().port);
});

function stop() {
  server.close(() => app.locals.closeDatabase());
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
