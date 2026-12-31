import { readFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';

// Один векторный фрагмент покрывает улицу Каюма Насыри и соседние кварталы.
const origin = 'https://tiles.openfreemap.org';
const tile = { z:14, x:10427, y:5119 };
const fallback = JSON.parse(readFileSync(new URL('../data/district.json', import.meta.url), 'utf8'));

export function decodeDistrict(bytes) {
  const {layers} = new VectorTile(new Pbf(bytes));
  if (!layers.transportation || !layers.building) throw new Error('В карте нет улиц или зданий.');
  const result = [];
  for (const name of ['landcover','water','building','transportation']) {
    const layer = layers[name];
    for (let i=0; i<(layer?.length || 0); i++) {
      const feature = layer.feature(i);
      if (name === 'transportation' && feature.properties.class === 'transit') continue;
      const {geometry} = feature.toGeoJSON(tile.x, tile.y, tile.z);
      result.push({ type:'Feature', geometry, properties:{layer:name, kind:feature.properties.class} });
    }
  }
  return result;
}

async function download(request) {
  const signal = AbortSignal.timeout(5500);
  const options = {signal, redirect:'error'};
  const metadata = await request(origin + '/planet', options);
  if (!metadata.ok) throw new Error('Ошибка TileJSON');
  const {tiles} = await metadata.json();
  const url = new URL(tiles[0].replace(/{([zxy])}/g, (_, key) => tile[key]));
  if (url.origin !== origin) throw new Error('Неизвестный сервер карты.');
  const response = await request(url, options);
  if (!response.ok) throw new Error('Ошибка загрузки карты.');
  return decodeDistrict(new Uint8Array(await response.arrayBuffer()));
}

// Общий запрос для одновременных посетителей. При сбое повторяем через 10 минут.
export function districtClient(request = fetch) {
  let cache, expires = 0;
  return function district() {
    if (!cache || Date.now() >= expires) {
      expires = Date.now() + 24 * 60 * 60 * 1000;
      cache = download(request)
        .then(features => ({ source:'online', features }))
        .catch(() => {
          expires = Date.now() + 600000;
          return { source:'local', features:fallback };
        });
    }
    return cache;
  };
}
