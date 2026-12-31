import { Router } from 'express';
import multer from 'multer';
import { checkCsrf } from './auth.js';
import { InputError, validateNews, validateWork } from '../services/validation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 8, fieldSize: 24 * 1024 }
}).single('image');

function redirect(req, res, view, flash) {
  req.session.flash = flash;
  res.redirect(303, '/admin?view=' + view);
}

function getRecord(collection, id) {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    throw new InputError('Неверный номер записи.');
  }
  const record = collection.get(Number(id));
  if (!record) throw new InputError('Запись уже удалена.');
  return record;
}

export function adminRouter(store, images) {
  const router = Router();
  const tabs = ['works', 'news', 'messages'];

  router.get('/', (req, res) => {
    const view = tabs.includes(req.query.view) ? req.query.view : 'works';
    const flash = req.session.flash;
    delete req.session.flash;
    res.render('admin', {
      view, csrf: req.session.csrf, error: flash?.error, success: flash?.success,
      works: store.works.all(), news: store.news.all(), messages: store.messages.all()
    });
  });

  // Работы и новости различаются полями и проверками, но сохраняются одинаково.
  function registerEditor(tab, validate) {
    const collection = store[tab];
    router.post(['/' + tab, '/' + tab + '/:id'], upload, checkCsrf, async (req, res) => {
      const fields = validate(req.body);
      const image = req.file ? await images.save(req.file) : null;
      let previous;
      try {
        // Читаем актуальную версию после обработки изображения.
        if (req.params.id) previous = getRecord(collection, req.params.id);
        fields.image = image || previous?.image;
        if (!fields.image) throw new InputError('Добавьте изображение.');
        if (previous) collection.edit(previous.id, fields);
        else collection.add(fields);
      } catch (error) {
        if (image) await images.remove(image);
        throw error;
      }
      if (image && previous) await images.remove(previous.image);
      redirect(req, res, tab, { success: previous ? 'Изменения сохранены.' : 'Запись добавлена.' });
    });
  }
  registerEditor('works', validateWork);
  registerEditor('news', validateNews);

  for (const tab of tabs) {
    router.post('/' + tab + '/:id/delete', checkCsrf, async (req, res) => {
      const record = getRecord(store[tab], req.params.id);
      store[tab].remove(record.id);
      if (record.image) await images.remove(record.image);
      redirect(req, res, tab, {
        success: tab === 'messages' ? 'Сообщение удалено.' : 'Запись удалена.'
      });
    });
  }

  router.use((error, req, res, next) => {
    const currentTab = req.path.split('/')[1];
    if (!tabs.includes(currentTab)) return next(error);
    if (error instanceof multer.MulterError) {
      const problem = error.code === 'LIMIT_FILE_SIZE'
        ? 'Размер изображения превышает 5 МБ.'
        : 'Проверьте размер полей и количество изображений.';
      return redirect(req, res, currentTab, { error: problem });
    }
    if (error instanceof InputError) {
      return redirect(req, res, currentTab, { error: error.message });
    }
    next(error);
  });

  return router;
}
