import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import sharp from 'sharp';
import { InputError } from './validation.js';

export function imageStorage(dataDir) {
  const directory = join(dataDir, 'uploads');
  mkdirSync(directory, { recursive: true });

  async function save(file) {
    if (!file) throw new InputError('Добавьте изображение.');
    let buffer;
    try {
      // Проверяем содержимое, не доверяем имени и MIME-типу из браузера.
      const photo = sharp(file.buffer, { limitInputPixels: 24_000_000 });
      const { format, pages } = await photo.metadata();
      if (!['jpeg', 'png', 'webp'].includes(format) || pages > 1) {
        throw new InputError('Выберите JPEG, PNG или WebP без анимации.');
      }
      buffer = await photo.rotate().resize({
        width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true
      }).webp({ quality: 87 }).toBuffer();
    } catch (error) {
      if (error instanceof InputError) throw error;
      throw new InputError('Не удалось прочитать изображение. Проверьте формат и размер до 24 Мп.');
    }
    const filename = randomUUID() + '.webp';
    await writeFile(join(directory, filename), buffer, { flag: 'wx' });
    return '/uploads/' + filename;
  }

  async function remove(url) {
    // Не удаляем из public исходные фотографии, которые могут использоваться повторно.
    if (!/^\/uploads\/[\da-f-]{36}\.webp$/.test(url)) return;
    try {
      await unlink(join(directory, basename(url)));
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Ошибка очистки загруженного файла', error);
    }
  }

  return { directory, save, remove };
}
