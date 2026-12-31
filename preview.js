import './build.js';
import { readFileSync, writeFileSync } from 'node:fs';
import ejs from 'ejs';

// В автономную версию входят только начальные записи, без данных из рабочей базы.
const read = file => readFileSync(file, 'utf8');
const embed = (file, type) => 'data:' + type + ';base64,' + readFileSync('public/' + file, 'base64');
const data = JSON.parse(read('data/seed.json'));
for (const rows of [data.works, data.news]) {
  rows.forEach((item, index) => { item.id = rows.length - index; });
}

const logo = embed('mark.svg', 'image/svg+xml');
const styles = read('public/app.css').replace(/url\(["']?(?:\.\/)?(assets\/[^'")]+\.woff2)["']?\)/g,
  (_, file) => 'url(' + embed(file, 'font/woff2') + ')');
const script = read('public/app.js').replaceAll('/mark.svg', logo).replace(/<\/script/gi, '<\\/script');
const district = read('data/district.json').replaceAll('<', '\\u003c');

const html = ejs.render(read('views/home.ejs'), data)
  .replace('<link rel="stylesheet" href="/app.css">', () => '<style>' + styles + '</style>')
  .replace('<script defer src="/app.js"></script>', '')
  .replaceAll('/mark.svg', logo)
  .replace(/\/images\/[a-z-]+\.webp/g, file => embed(file, 'image/webp'))
  .replace('<a href="/admin">Вход для флориста</a>', '<small>Офлайн-просмотр</small>')
  .replace('</body>', () => '<script type="application/json" id="district">' + district +
    '</script><script>' + script + '</script></body>');
writeFileSync('Lutik.html', html);
console.log('Готово. Откройте Lutik.html в браузере.');
