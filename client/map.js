import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const place = [55.78038, 49.11623];
function style({properties:{layer, kind}}) {
  const common = { fillOpacity:1, stroke:false };
  if (layer === 'water') return {...common, fillColor:'#accfd4'};
  if (layer === 'landcover') return {...common, fillColor:'#cbd8b5'};
  if (layer === 'building') return {...common, fillColor:'#d9cabb'};
  const weight = {primary:12,secondary:10,tertiary:9,minor:8,service:4}[kind] || 2;
  return {weight, color:'#fffefa', opacity:1};
}

async function showMap(element) {
  const saved = document.getElementById('district');
  const response = saved
    ? Response.json({ features: JSON.parse(saved.textContent), source: 'local' })
    : await fetch('/api/map');
  if (!response.ok) throw new Error('Ошибка карты');
  const {features,source} = await response.json();
  const bounds = [[55.7771,49.109],[55.786,49.130]];
  const map = L.map(element, {
    scrollWheelZoom:false, attributionControl:false, preferCanvas:true,
    minZoom:16, maxZoom:18, maxBounds:bounds, maxBoundsViscosity:1
  }).setView(place,16);
  L.control.attribution({prefix:false}).addTo(map);
  const attribution = '<a href="https://openfreemap.org/">OpenFreeMap</a> · ' +
    '<a href="https://openmaptiles.org/">OpenMapTiles</a> · ' +
    '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';
  L.geoJSON(features, {style, attribution, interactive:false}).addTo(map);
  const icon = L.divIcon({html:'<img src="/mark.svg" width="32" height="32" alt="">',
    iconSize:[48,48], className:'studio-marker'});
  L.marker(place, {icon, title:'Студия Лютик', alt:'Студия Лютик'})
    .bindTooltip('Лютик · ул. Каюма Насыри',{permanent:true, direction:'top', offset:[0,-24]}).addTo(map);
  element.dataset.source = source;
}

// Загружаем карту, только когда посетитель приблизился к контактам.
export function setupMap(element) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    showMap(element).catch(() => {
      element.classList.add('offline');
      element.textContent = 'Карта временно недоступна. Ориентир — Старо-Татарская слобода, Казань.';
    });
  }, {rootMargin:'180px'});
  observer.observe(element);
}
