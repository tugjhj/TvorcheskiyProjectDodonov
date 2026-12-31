import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { Gallery } from './Gallery.jsx';
import { Contact } from './Contact.jsx';
import { setupMap } from './map.js';
import './style.css';

const container = document.getElementById('pieces');
const works = JSON.parse(container.dataset.items);
function FlowerStudio() {
  const [draft, setDraft] = useState('');
  function ask(title) {
    setDraft(text => {
      if (text.includes(title)) return text;
      const prefix = 'Хочу заказать «' + title + '». ';
      return text.length + prefix.length <= 2000 ? prefix + text : text;
    });
    const target = document.querySelector('#contact-form');
    target.scrollIntoView({block: 'center'});
    target.querySelector('[name=name]').focus({preventScroll: true});
  }
  return <>
    <Gallery works={works} ask={ask}/>
    {createPortal(<Contact draft={draft} setDraft={setDraft}/>, document.getElementById('contact-form'))}
  </>;
}
createRoot(container).render(<FlowerStudio/>);

const menu = document.querySelector('.menu');
const nav = document.getElementById('nav');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

for (const opener of document.querySelectorAll('.read')) {
  const dialog = document.getElementById('post-' + opener.dataset.post);
  opener.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
}

setupMap(document.getElementById('map'));
