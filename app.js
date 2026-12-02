'use strict';
const field = id => document.getElementById(id);
const buttons = [...document.querySelectorAll('[data-method]')];

function value(id, validate = () => true, hint = '') {
  const input = field(id);
  const text = input.value.trim();
  input.setCustomValidity(text && validate(text) ? '' : hint || 'Заполните поле.');
  if (!input.reportValidity()) throw new Error(input.validationMessage);
  return text;
}

function chatId(id) {
  const phone = value(id, text => /^\+?[1-9]\d{5,14}$/.test(text.replace(/[\s()-]/g, '')),
    'Введите международный номер с кодом страны.');
  return phone.replace(/\D/g, '') + '@c.us';
}

function payload(method) {
  if (method === 'sendMessage') return { chatId: chatId('phone'), message: value('message') };
  if (method === 'sendFileByUrl') {
    const recipient = chatId('filePhone');
    const urlFile = value('url', text => /^https?:\/\//i.test(text), 'Введите HTTP(S)-ссылку на файл.');
    const url = new URL(urlFile);
    let fileName = url.pathname.split('/').pop() || 'file';
    try { fileName = decodeURIComponent(fileName); } catch { /* Keep the encoded filename. */ }
    return { chatId: recipient, urlFile, fileName: fileName.replace(/[/\\]/g, '_') };
  }
}

async function request(method) {
  let timer;
  const status = field('status');
  const output = field('output');
  try {
    const instance = value('instance');
    const token = value('token');
    const body = payload(method);
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), 30000);
    buttons.forEach(button => button.disabled = true);
    output.value = '';
    status.textContent = method + ' · выполняется';
    const host = instance.slice(0, 4) + '.api.green-api.com';
    const response = await fetch('https://' + host + '/waInstance' + instance + '/' + method + '/' + encodeURIComponent(token), {
      method: body ? 'POST' : 'GET',
      headers: body ? {'Content-Type':'application/json'} : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal, credentials:'omit', cache:'no-store', redirect:'error'
    });
    const text = await response.text();
    try { output.value = JSON.stringify(JSON.parse(text), null, 2); }
    catch { output.value = text || '(Пустой ответ)'; }
    status.textContent = method + ' · HTTP ' + response.status;
  } catch (error) {
    status.textContent = method + ' · ошибка';
    output.value = error.name === 'AbortError' ? 'Истекло время ожидания ответа.' :
      error instanceof TypeError ? 'Не удалось выполнить запрос. Проверьте подключение и idInstance.' : error.message;
  } finally {
    clearTimeout(timer);
    buttons.forEach(button => button.disabled = false);
    if (window.matchMedia('(max-width:700px)').matches && !document.activeElement.matches(':invalid')) output.scrollIntoView();
  }
}
buttons.forEach(button => button.addEventListener('click', () => request(button.dataset.method)));
