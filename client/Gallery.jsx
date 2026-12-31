import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, Plus, X } from 'lucide-react';
import WorkSlider from './WorkSlider.jsx';

import { formatPrice } from './price.js';

const storageKey = 'lutik-saved';
const all = 'Все';
const favorites = 'Избранное';

function readFavorites(works) {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(ids) ? works.map(w => w.id).filter(id => ids.includes(id)) : [];
  } catch {
    return [];
  }
}

export function Gallery({ works, ask }) {
  const [saved, setSaved] = useState(() => readFavorites(works));
  const [category, setCategory] = useState(all);
  const [limit, setLimit] = useState(8);
  const [slider, setSlider] = useState(null);
  const categories = [all, ...new Set(works.map(w => w.category))];
  const filtered = works.filter(w => category === favorites ? saved.includes(w.id) : category === all || category === w.category);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
    catch { /* В приватном режиме избранное остаётся в памяти вкладки. */ }
  }, [saved]);

  function select(name) {
    setCategory(name);
    setLimit(8);
  }
  function likeButton(work) {
    const active = saved.includes(work.id);
    const label = active ? 'Убрать из избранного' : 'Добавить в избранное';
    return <button className="round like" aria-pressed={active} aria-label={label + ' — ' + work.title}
      title={label} onClick={() => setSaved(ids => active ? ids.filter(id => id !== work.id) : [...ids, work.id])}>
      <Heart size={20} strokeWidth={1.6} fill={active ? 'currentColor' : 'none'}/>
    </button>;
  }

  return <>
    {createPortal(<button className="saved" title="Избранное" aria-label={'Избранное, позиций: ' + saved.length}
        aria-pressed={category === favorites} onClick={() => {
          select(category === favorites ? all : favorites);
          document.querySelector('#gallery').scrollIntoView();
        }}>
      <Heart strokeWidth={1.55} size={23}/>{saved.length > 0 && <span>{saved.length}</span>}
    </button>, document.getElementById('saved-button'))}
    <div className="collection-bar">
      <h2>{category === favorites ? favorites : 'Каталог'}</h2>
      <div className="tabs" role="group" aria-label="Категории цветов">
        {category === favorites ?
          <button onClick={() => select(all)}>Весь каталог <X size={15}/></button> :
          categories.map(item => <button key={item} aria-pressed={category === item}
            onClick={() => select(item)}>{item}</button>)}
      </div>
    </div>
    {!filtered.length && <p className="empty" role="status">{category === favorites ?
      'Пока нет сохранённых цветов. Нажмите на сердечко на фотографии, чтобы добавить её в избранное.' :
      'В студии готовится новая коллекция.'}</p>}
    <div className="grid">
      {filtered.slice(0, limit).map((w, index) => <article className="piece" key={w.id}>
        <button className="piece-open" onClick={() => setSlider({items: filtered, start: index})} aria-haspopup="dialog">
          <span className="thumb"><img src={w.image} loading={index < 4 ? 'eager' : 'lazy'} alt=""/></span>
          <span className="caption">{w.title}</span>
          <span className="type">{formatPrice(w.price)}</span>
        </button>
        {likeButton(w)}
      </article>)}
    </div>
    {filtered.length > limit && <button className="pill outline more" onClick={() => setLimit(n => n + 8)}>
      Показать ещё <Plus size={19}/>
    </button>}
    {slider && <WorkSlider {...slider} ask={ask} onClose={() => setSlider(null)} likeButton={likeButton}/>}
  </>;
}
