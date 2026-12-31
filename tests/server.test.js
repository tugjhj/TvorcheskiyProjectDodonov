import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../app.js';
import { openStore } from '../models/store.js';

const password = 'example-test-password';
const work = { title: 'Ромашки', price: 1800, category: 'Букеты', description: 'Садовые ромашки' };
const post = { title: 'Открытие', body: 'Приходите на открытие!', date: '2026-03-10' };

function fixture(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'lutik-test-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const seedFile = join(dataDir, 'seed.json');
  writeFileSync(seedFile, JSON.stringify({
    works: [{ ...work, image: '/images/01.webp' }],
    news: [{ ...post, image: '/images/02.webp' }]
  }));
  return { dataDir, seedFile, password };
}

async function start(t) {
  const app = createApp(fixture(t));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    app.locals.closeDatabase();
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  let cookie = '';
  async function send(path, options = {}) {
    const response = await fetch(url + path, {
      redirect: 'manual', ...options, headers: { cookie, ...options.headers }
    });
    const updated = response.headers.get('set-cookie');
    if (updated) cookie = updated.split(';')[0];
    return response;
  }

  const getForm = async path => {
    const response = await send(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    return html.match(/name="_csrf" value="([^"]+)"/)[1];
  };

  const submit = (path, fields) => send(path, {
    method: 'POST', body: fields instanceof FormData ? fields : new URLSearchParams(fields)
  });

  async function login() {
    const token = await getForm('/admin/login');
    const result = await submit('/admin/login', { _csrf: token, password });
    assert.equal(result.status, 303);
    const csrf = await getForm('/admin');
    assert.notEqual(csrf, token);
    return csrf;
  }
  return { send, submit, getForm, login };
}

async function photoForm(_csrf, fields) {
  const form = new FormData();
  form.set('_csrf', _csrf);
  for (const [field, value] of Object.entries(fields)) form.set(field, value);
  const bytes = await sharp({
    create: { width: 10, height: 10, channels: 3, background: '#a44c34' }
  }).png().toBuffer();
  form.set('image', new Blob([bytes], { type: 'image/png' }), 'sample.png');
  return form;
}

test('повторный запуск не восстанавливает удалённые записи', t => {
  const { dataDir, seedFile } = fixture(t);
  const store = openStore(dataDir, seedFile);
  store.works.remove(1);
  store.close();
  const next = openStore(dataDir, seedFile);
  assert.deepEqual(next.works.all(), []);
  assert.equal(next.news.all().length, 1);
  next.close();
});

test('нужны пароль и сеанс, выход из админки завершает доступ', async t => {
  const { send, submit, login, getForm } = await start(t);
  assert.equal((await send('/admin')).headers.get('location'), '/admin/login');
  assert.equal((await submit('/admin/works/1/delete', {})).status, 303);
  const token = await getForm('/admin/login');
  assert.equal((await submit('/admin/login', { password })).status, 403);
  assert.equal((await submit('/admin/login', { password: 'wrong', _csrf: token })).status, 401);
  const _csrf = await login();
  assert.equal((await submit('/admin/works/1/delete', { _csrf: token })).status, 403);
  assert.equal((await submit('/admin/logout', { _csrf })).status, 303);
  assert.equal((await send('/admin')).headers.get('location'), '/admin/login');
  assert.equal((await (await send('/api/works')).json()).length, 1);
});

test('галерея принимает фото, сохраняет правки и очищает файл при удалении', async t => {
  const { send, submit, login } = await start(t);
  const _csrf = await login();
  const list = async () => (await send('/api/works')).json();
  const form = await photoForm(_csrf, { ...work, title: 'Лютики' });
  assert.equal((await submit('/admin/works', form)).status, 303);
  const [newWork] = await list();
  assert.equal(newWork.title, 'Лютики');
  assert.match(newWork.image, /^\/uploads\/[\da-f-]+\.webp$/);
  assert.equal((await send(newWork.image)).headers.get('content-type'), 'image/webp');
  const path = '/admin/works/' + newWork.id;
  await submit(path, { ...work, title: 'Полевые цветы', _csrf });
  const [updated] = await list();
  assert.equal(updated.title, 'Полевые цветы');
  assert.equal(updated.image, newWork.image);
  assert.equal(updated.price, 1800);
  for (const price of ['-2', '2500.5', '1000001', '']) {
    await submit(path, { ...work, price, _csrf });
    assert.equal((await list())[0].price, 1800);
  }
  await submit(path, { ...work, price: '0', _csrf });
  assert.equal((await list())[0].price, 0);
  await submit(path + '/delete', { _csrf });
  assert.equal((await list()).length, 1);
  assert.equal((await send(newWork.image)).status, 404);
});

test('проверяются тип и размер изображения, категория и календарная дата', async t => {
  const { send, submit, login } = await start(t);
  const _csrf = await login();
  const form = await photoForm(_csrf, work);
  form.set('image', new Blob(['not a photo'], { type: 'image/png' }), 'file.png');
  await submit('/admin/works', form);
  form.set('image', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'big.png');
  await submit('/admin/works', form);
  assert.match(await (await send('/admin')).text(), /превышает 5 МБ/);
  await submit('/admin/works/1', { ...work, category: 'Прочее', _csrf });
  const works = await (await send('/api/works')).json();
  assert.equal(works.length, 1);
  assert.equal(works[0].category, 'Букеты');
  await submit('/admin/news/1', { ...post, date: '2026-02-31', _csrf });
  assert.match(await (await send('/admin?view=news')).text(), /Проверьте дату/);
});

test('новости добавляются, редактируются и удаляются', async t => {
  const { send, submit, login } = await start(t);
  const _csrf = await login();
  const news = async () => (await send('/admin?view=news')).text();
  await submit('/admin/news', await photoForm(_csrf, { ...post, title: 'Ярмарка' }));
  assert.match(await news(), /Ярмарка/);
  await submit('/admin/news/2', { ...post, title: 'Выставка', _csrf });
  assert.match(await news(), /Выставка/);
  await submit('/admin/news/2/delete', { _csrf });
  assert.doesNotMatch(await news(), /Выставка/);
});

test('обращения проходят проверку, видны только администратору и удаляются', async t => {
  const { send, submit, login } = await start(t);
  const fields = { name: 'Инна', email: 'test@example.org', message: 'Хочу купить <букет>' };
  const contact = data => send('/api/contact', {
    method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' }
  });
  assert.equal((await contact({ ...fields, email: 'test' })).status, 400);
  const result = await contact(fields);
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { ok: true });
  const path = '/admin?view=messages';
  assert.equal((await send(path)).headers.get('location'), '/admin/login');
  const _csrf = await login();
  const inbox = await (await send(path)).text();
  assert.match(inbox, /Инна/);
  assert.match(inbox, /&lt;букет&gt;/);
  await submit('/admin/messages/1/delete', { _csrf });
  assert.doesNotMatch(await (await send(path)).text(), /Инна/);
});

test('частые сообщения и неверные пароли ограничены', async t => {
  const { submit, getForm } = await start(t);
  const _csrf = await getForm('/admin/login');
  for (let i = 0; i < 9; i++) {
    const response = await submit('/admin/login', { _csrf, password: 'wrong' });
    assert.equal(response.status, i === 8 ? 429 : 401);
  }
  for (let i = 0; i < 7; i++) {
    const response = await submit('/api/contact', {});
    assert.equal(response.status, i === 6 ? 429 : 400);
  }
});

test('главная страница включает все разделы, работы и новости из базы', async t => {
  const {send} = await start(t);
  const response = await send('/');
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const id of ['gallery','studio','news','contacts']) {
    assert.ok(html.includes('id="' + id + '"'));
    assert.equal(html.split('href="#' + id + '"').length >= 3, true);
  }
  assert.ok(html.includes(work.title));
  assert.ok(html.includes(post.title));
  assert.ok(html.includes(post.body));
  assert.ok(!html.includes(password));
  assert.equal((await (await send('/api/works')).json())[0].title, work.title);
});
