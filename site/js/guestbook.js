// 방명록(축하 한마디). 글은 모두 textContent로만 넣는다.
import { reasonMessage } from './rules.js';

const PAGE = 10;

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

export function initGuestbook(api, root) {
  let entries = [];
  let shown = PAGE;
  let sending = false;

  const formBox = el('div', { class: 'gb-form' });
  const name = el('input', { class: 'rsvp-input', type: 'text', maxlength: '20', placeholder: '이름', 'aria-label': '이름' });
  const message = el('textarea', { class: 'rsvp-input gb-text', maxlength: '300', rows: '3', placeholder: '두 사람에게 남길 말', 'aria-label': '남길 말' });
  const counter = el('span', { class: 'gb-counter' }, '0 / 300');
  const send = el('button', { class: 'gb-send', type: 'button' }, '남기기');
  const status = el('p', { class: 'gb-status', role: 'status' });
  const bar = el('div', { class: 'gb-bar' });
  bar.append(counter, send);
  formBox.append(name, message, bar, status);

  const list = el('ul', { class: 'gb-list' });
  const more = el('button', { class: 'gb-more', type: 'button', hidden: '' }, '더 보기');
  root.append(formBox, list, more);

  function render() {
    list.replaceChildren();
    for (const e of entries.slice(0, shown)) {
      const li = el('li', { class: 'gb-item' });
      const head = el('p', { class: 'gb-head' });
      head.append(el('span', { class: 'gb-name' }, e.name), el('span', { class: 'gb-date' }, e.date));
      li.append(head, el('p', { class: 'gb-msg' }, e.message));
      list.append(li);
    }
    if (!entries.length) list.append(el('li', { class: 'gb-empty' }, '첫 축하를 남겨 주세요'));
    more.hidden = entries.length <= shown;
  }

  async function load() {
    const res = await api.guestbook();
    if (res.ok) { entries = res.entries; render(); }
    else list.replaceChildren(el('li', { class: 'gb-empty' }, '축하 글을 불러오지 못했어요'));
  }

  message.addEventListener('input', () => { counter.textContent = `${message.value.length} / 300`; });
  more.addEventListener('click', () => { shown += PAGE; render(); });
  send.addEventListener('click', async () => {
    if (sending) return;
    if (!name.value.trim()) { status.textContent = '이름을 적어 주세요.'; return; }
    if (!message.value.trim()) { status.textContent = reasonMessage('invalid', 2, 'message'); return; }
    sending = true;
    send.disabled = true;
    status.textContent = '보내는 중…';
    const res = await api.postGuestbook({ name: name.value, message: message.value });
    sending = false;
    send.disabled = false;
    if (!res.ok) { status.textContent = reasonMessage(res.reason, 2, res.field); return; }
    status.textContent = '고맙습니다. 축하가 전해졌어요.';
    message.value = '';
    counter.textContent = '0 / 300';
    shown = PAGE;
    await load();
  });

  load();
}
