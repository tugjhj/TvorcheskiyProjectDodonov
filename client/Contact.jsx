import React, { useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';

export function Contact({ draft, setDraft }) {
  const offline = Boolean(document.getElementById('district'));
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function send(event) {
    event.preventDefault();
    if (pending || offline) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setPending(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(fields), signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        setFeedback({error: result.error || 'Проверьте поля и повторите отправку.'});
        return;
      }
      form.reset();
      setDraft('');
      setFeedback({sent:true});
    } catch {
      setFeedback({error: 'Не удалось получить ответ от студии. Проверьте соединение и попробуйте ещё раз.'});
    } finally { setPending(false); }
  }

  return <form onSubmit={send} onInput={() => setFeedback(null)} id="write">
    <h3>Написать флористу</h3>
    <p>Укажите дату, пожелания к букету и удобное время доставки.</p>
    <fieldset disabled={pending}>
      <div className="inputs">
        <label>Имя<input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Ваше имя"/></label>
        <label>Электронная почта<input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="mail@example.ru"/></label>
      </div>
      <label>Сообщение<textarea name="message" rows="4" value={draft} onChange={e => setDraft(e.target.value)}
        required minLength={10} maxLength={2000} placeholder="От 10 символов"/></label>
      {offline ? <p>В режиме просмотра можно составить заявку. Для отправки запустите сервер проекта.</p> :
        <button className="pill solid" type="submit">{pending ? 'Отправляем…' : 'Отправить сообщение'} <ArrowUpRight size={20}/></button>}
    </fieldset>
    <div aria-live="polite" className="notice">
      {feedback?.sent && !draft && <p><Check size={19}/> Ваше сообщение доставлено в студию.</p>}
      {feedback?.error && <p className="error">{feedback.error}</p>}
    </div>
  </form>;
}
