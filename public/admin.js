'use strict';

const toggle = document.querySelector('#toggle-password');
if (toggle) {
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const password = document.querySelector('#password');
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
  });
}

const localTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeStyle: 'short' });
for (const time of document.querySelectorAll('.message time')) {
  time.textContent = localTime.format(new Date(time.dateTime));
}

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}

const confirmation = document.querySelector('#confirm-delete');
if (confirmation) {
  const form = confirmation.querySelector('form');
  const base = form.action;
  for (const button of document.querySelectorAll('[data-delete]')) {
    button.addEventListener('click', () => {
      const row = button.closest('article');
      confirmation.querySelector('#delete-title').textContent = row.querySelector('h2').textContent;
      form.action = base + '/' + row.dataset.id + '/delete';
      confirmation.showModal();
    });
  }
}

const editor = document.querySelector('#editor');
if (editor) {
  const form = editor.querySelector('form');
  const fields = form.elements;
  const base = form.action;
  const heading = editor.querySelector('h2');
  const preview = editor.querySelector('#preview');
  const fileInput = fields.image;
  let existingImage = '';
  let previewUrl = '';

  function releasePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
  }

  function showPreview(url) {
    preview.hidden = !url;
    if (url) preview.src = url;
    else preview.removeAttribute('src');
  }

  // Полный текст остаётся в разметке даже при сокращении его средствами CSS.
  for (const button of document.querySelectorAll('[data-edit]')) {
    button.addEventListener('click', () => {
      const row = button.closest('article');
      form.reset();
      form.action = row ? base + '/' + row.dataset.id : base;
      heading.textContent = (row ? 'Изменить ' : 'Добавить ') + heading.dataset.noun;
      editor.querySelector('#image-label').textContent = row ? 'Заменить фотографию (необязательно)' : 'Фотография';
      fileInput.required = !row;
      fileInput.setCustomValidity('');
      existingImage = row ? row.querySelector('img').src : '';
      showPreview(existingImage);
      if (row) {
        fields.title.value = row.querySelector('h2').textContent;
        const text = row.querySelector('.copy p').textContent;
        if (fields.category) {
          fields.category.value = row.querySelector('.category').textContent;
          fields.price.value = row.querySelector('[data-price]').dataset.price;
          fields.description.value = text;
        } else {
          fields.date.value = row.querySelector('time').dateTime;
          fields.body.value = text;
        }
      } else if (fields.date) {
        const today = new Date();
        fields.date.valueAsNumber = today.getTime() - today.getTimezoneOffset() * 60000;
      }
      editor.showModal();
      editor.scrollTop = 0;
    });
  }

  fileInput.addEventListener('change', () => {
    releasePreview();
    const file = fileInput.files[0];
    let error = '';
    if (file && !fileInput.accept.split(',').includes(file.type)) error = 'Выберите JPEG, PNG или WebP.';
    if (file && file.size > 5 * 1024 * 1024) error = 'Размер файла превышает 5 МБ.';
    fileInput.setCustomValidity(error);
    if (file && !error) previewUrl = URL.createObjectURL(file);
    showPreview(previewUrl || existingImage);
    if (error) fileInput.reportValidity();
  });
  editor.addEventListener('close', releasePreview);
}
