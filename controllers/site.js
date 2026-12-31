import { districtClient } from '../services/map.js';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { validateContact } from '../services/validation.js';

export function siteRouter(store) {
  const router = Router();
  const district = districtClient();
  router.get('/api/map', async (req, res) => res.json(await district()));

  router.get('/', (req, res) => {
    res.render('home', { works: store.works.all(), news: store.news.all() });
  });
  router.get('/api/works', (req, res) => res.json(store.works.all()));

  const limitMessages = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 6,
    standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Слишком много обращений. Повторите отправку через 15 минут.' }
  });
  router.post('/api/contact', limitMessages, (req, res) => {
    store.messages.add(validateContact(req.body));
    res.status(201).json({ ok: true });
  });

  return router;
}
