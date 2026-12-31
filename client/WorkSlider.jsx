import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';

import { formatPrice } from './price.js';

// Индекс всегда относится к выбранной категории, даже когда список отфильтрован.
export default function WorkSlider({ items, start, onClose, ask, likeButton }) {
  const [index, setIndex] = useState(start);
  const dialog = useRef(null);
  const swipe = useRef(null);
  const work = items[index];
  const count = items.length;
  const step = delta => setIndex(current => (current + delta + count) % count);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function keydown(event) {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  }

  function touchEnd(e) {
    const startPoint = swipe.current;
    swipe.current = null;
    if (!startPoint || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - startPoint.clientX;
    const dy = e.changedTouches[0].clientY - startPoint.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }

  return <dialog ref={dialog} onClose={onClose} onKeyDown={keydown} className="viewer"
      aria-labelledby="work-title" onClick={e => { if (e.target === e.currentTarget) dialog.current.close(); }}>
    <div className="viewer-body">
      <button className="round close" aria-label="Закрыть" onClick={() => dialog.current.close()}><X/></button>
      <div className="visual" onTouchStart={e => { swipe.current = e.touches.length === 1 ? e.touches[0] : null; }}
        onTouchEnd={touchEnd} onTouchCancel={() => {swipe.current = null;}}>
        <img key={work.id} src={work.image} alt={work.title}/>
      </div>
      <div className="work-copy">
        <div aria-live="polite">
          <div className="eyebrow">{work.category}</div>
          <h3 id="work-title">{work.title}</h3>
          <p>{work.description}</p>
          <strong className="price">{formatPrice(work.price)}</strong>
        </div>
        <div className="work-actions">
          <button className="pill solid" onClick={() => {dialog.current.close(); ask(work.title);}}>
            Заказать <ArrowUpRight size={19}/>
          </button>
          {likeButton(work)}
        </div>
        {count > 1 && <div className="switch">
          <button className="round" aria-label="Предыдущая работа" onClick={() => step(-1)}><ArrowLeft/></button>
          <span aria-live="polite">{index + 1} / {count}</span>
          <button className="round" aria-label="Следующая работа" onClick={() => step(1)}><ArrowRight/></button>
        </div>}
      </div>
    </div>
  </dialog>;
}
