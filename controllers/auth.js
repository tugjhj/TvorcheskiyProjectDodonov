import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import session from 'express-session';

const cookieName = 'lutik.admin';
const newToken = () => randomBytes(32).toString('hex');
const digest = value => createHash('sha256').update(value).digest();

export function checkCsrf(req, res, next) {
  if (!req.session.csrf || req.body?._csrf !== req.session.csrf) {
    return res.status(403).send('Форма устарела. Обновите страницу и попробуйте ещё раз.');
  }
  next();
}

export function authRouter(password) {
  const router = Router();
  const expected = digest(password);

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // Сеансы нужны только в панели. После перезапуска вход выполняется заново.
  router.use(session({
    name: cookieName,
    secret: newToken(),
    saveUninitialized: false, resave: false, rolling: true,
    cookie: { path: '/admin', httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 3600000 }
  }));

  router.get('/login', (req, res) => {
    if (req.session.admin) return res.redirect('/admin');
    req.session.csrf ??= newToken();
    res.render('login', { csrf: req.session.csrf, error: '' });
  });

  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 8, skipSuccessfulRequests: true,
    standardHeaders: 'draft-8', legacyHeaders: false,
    handler(req, res) {
      res.status(429).render('login', {
        csrf: req.session.csrf, error: 'Слишком много попыток. Попробуйте через 15 минут.'
      });
    }
  });

  router.post('/login', checkCsrf, loginLimit, (req, res, next) => {
    const input = req.body.password;
    if (typeof input !== 'string' || !timingSafeEqual(digest(input), expected)) {
      return res.status(401).render('login', {
        csrf: req.session.csrf, error: 'Неверный пароль.'
      });
    }
    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.admin = true;
      req.session.csrf = newToken();
      res.redirect(303, '/admin');
    });
  });

  router.use((req, res, next) => {
    if (!req.session.admin) return res.redirect(303, '/admin/login');
    next();
  });
  router.post('/logout', checkCsrf, (req, res, next) => {
    req.session.destroy(error => {
      if (error) return next(error);
      res.clearCookie(cookieName, { path: '/admin' });
      res.redirect(303, '/admin/login');
    });
  });

  return router;
}
