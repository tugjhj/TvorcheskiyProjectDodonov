const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0
});

export function formatPrice(price) {
  return price ? rubles.format(price) : 'Цена по запросу';
}
