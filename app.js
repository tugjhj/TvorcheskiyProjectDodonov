import express from 'express';
import helmet from 'helmet';
import { join } from 'node:path';
import { siteRouter } from './controllers/site.js';
import { adminRouter } from './controllers/admin.js';
import { authRouter } from './controllers/auth.js';
import { openStore } from './models/store.js';
import { imageStorage } from './services/images.js';
import { InputError } from './services/validation.js';

const root = import.meta.dirname;

export function createApp({
  password,
  dataDir = join(root, 'var'),
  seedFile = join(root, 'data', 'seed.json'),
  behindProxy = false
}) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 200) {
    throw new Error('В ADMIN_PASSWORD должно быть от 12 до 200 символов.');
  }

  const app = express();
  const images = imageStorage(dataDir);
  const store = openStore(dataDir, seedFile);
  app.locals.closeDatabase = store.close;
  app.set('views', join(root, 'views'));
  app.set('view engine', 'ejs');
  if (behindProxy) app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null
      }
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));
  app.use(express.json({ limit: '48kb' }));
  app.use(express.urlencoded({ extended: false, limit: '48kb', parameterLimit: 12 }));
  app.use('/uploads', express.static(images.directory, { index: false }));
  app.use(express.static(join(root, 'public'), { index: false }));
  app.use('/admin', authRouter(password), adminRouter(store, images));
  app.use(siteRouter(store));

  app.use((req, res) => res.status(404).send('Страница не найдена.'));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error instanceof InputError ? 400 :
      (error.status >= 400 && error.status < 500 ? error.status : 500);
    if (status === 500) console.error(error);
    let message = status === 500 ? 'Ошибка сервера. Повторите попытку позже.' : 'Проверьте данные формы.';
    if (status === 413) message = 'Слишком большой объём данных.';
    if (error instanceof InputError) message = error.message;
    if (req.path.startsWith('/api/')) return res.status(status).json({ error: message });
    res.status(status).send(message);
  });

  return app;
}
