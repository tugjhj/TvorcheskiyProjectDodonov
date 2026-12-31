export class InputError extends Error {}

function field(value, name, min, max) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < min || text.length > max || text.includes('\0')) {
    throw new InputError(`Поле «${name}» должно содержать от ${min} до ${max} символов.`);
  }
  return text;
}

export function validateContact(data = {}) {
  const name = field(data.name, 'Имя', 2, 80);
  const email = field(data.email, 'Электронная почта', 3, 254);
  const message = field(data.message, 'Сообщение', 10, 2000);
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new InputError('Проверьте адрес электронной почты.');
  }
  return { name, email, message, createdAt: new Date().toISOString() };
}

export function validateWork(data) {
  const title = field(data.title, 'Название', 2, 120);
  const description = field(data.description, 'Описание', 5, 600);
  if (!['Букеты', 'Композиции', 'Свадебные'].includes(data.category)) {
    throw new InputError('Выберите категорию работы.');
  }
  const raw = data.price;
  if (!['number', 'string'].includes(typeof raw) || !/^[0-9]{1,7}$/.test(String(raw)) || Number(raw) > 1000000) {
    throw new InputError('Укажите цену в рублях от 0 до 1 000 000.');
  }
  return { title, description, price: Number(raw), category: data.category };
}

export function validateNews(data) {
  const title = field(data.title, 'Заголовок', 2, 120);
  const body = field(data.body, 'Текст новости', 10, 5000);
  const date = field(data.date, 'Дата', 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new InputError('Проверьте дату публикации.');
  }
  return { title, body, date };
}
