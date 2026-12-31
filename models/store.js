import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Имена таблиц и полей задаются только здесь. Значения из форм
// попадают в запросы через параметры подготовленных выражений.
function collection(db, table, fields, order) {
  const values = fields.map(() => '?').join(', ');
  const sets = fields.map(field => field + ' = ?').join(', ');
  const list = db.prepare(`SELECT * FROM ${table} ORDER BY ${order}`);
  const find = db.prepare(`SELECT * FROM ${table} WHERE id = ?`);
  const insert = db.prepare(`INSERT INTO ${table} (${fields.join(', ')}) VALUES (${values})`);
  const update = db.prepare(`UPDATE ${table} SET ${sets} WHERE id = ?`);
  const remove = db.prepare(`DELETE FROM ${table} WHERE id = ?`);
  const params = record => fields.map(field => record[field]);

  return {
    all: () => list.all(),
    get: id => find.get(id),
    add: record => insert.run(...params(record)).lastInsertRowid,
    edit: (id, record) => update.run(...params(record), id).changes,
    remove: id => remove.run(id).changes
  };
}

export function openStore(dataDir, seedFile) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'lutik.sqlite'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS works (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, description TEXT NOT NULL, image TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price BETWEEN 0 AND 1000000),
      category TEXT NOT NULL CHECK (category IN ('Букеты', 'Композиции', 'Свадебные'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, body TEXT NOT NULL, image TEXT NOT NULL, date TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, createdAt TEXT NOT NULL
    ) STRICT;
  `);

  const works = collection(db, 'works', ['title', 'description', 'category', 'price', 'image'], 'id DESC');
  const news = collection(db, 'news', ['title', 'body', 'image', 'date'], 'date DESC, id DESC');
  const messages = collection(db, 'messages', ['name', 'email', 'message', 'createdAt'], 'id DESC');

  // Начальные записи загружаются один раз. После удаления последней
  // работы пустая галерея сохраняется и при перезапуске.
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('PRAGMA user_version').get().user_version === 0) {
      const initial = JSON.parse(readFileSync(seedFile, 'utf8'));
      for (const work of initial.works.reverse()) works.add(work);
      for (const post of initial.news.reverse()) news.add(post);
      db.exec('PRAGMA user_version = 1');
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }

  return { works, news, messages, close: () => db.close() };
}
