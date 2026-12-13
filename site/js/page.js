// 본문 그리기. 하객이 쓴 글이 아니어도 값은 모두 textContent로 넣는다.
import { daysUntil, monthGrid } from './rules.js';

const pick = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

export function showToast(text) {
  const t = document.getElementById('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { t.hidden = true; }, 1800);
}

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

function renderCalendar(config) {
  const [y, m, d] = config.eventDate.split('-').map(Number);
  const table = el('table');
  const head = el('tr');
  ['일', '월', '화', '수', '목', '금', '토'].forEach((w, i) => head.append(el('th', i === 0 ? { class: 'sun' } : {}, w)));
  table.append(head);
  for (const week of monthGrid(y, m)) {
    const tr = el('tr');
    week.forEach((day, i) => {
      const td = el('td', {});
      if (i === 0) td.classList.add('sun');
      if (day === d) { td.classList.add('day'); td.append(el('span', {}, String(day))); }
      else if (day) td.textContent = String(day);
      tr.append(td);
    });
    table.append(tr);
  }
  document.getElementById('calendar').replaceChildren(table);

  const left = daysUntil(config.eventDate, Date.now());
  const dday = document.getElementById('dday');
  if (left > 0) {
    dday.replaceChildren('두 사람의 결혼식이 ', el('b', {}, `${left}일`), ' 남았어요');
  } else if (left === 0) {
    dday.textContent = '오늘, 두 사람이 결혼해요';
  } else {
    dday.hidden = true;
  }
}

function renderMap(config) {
  const q = encodeURIComponent(config.venue.mapQuery || config.venue.address);
  document.getElementById('map-naver').href = `https://map.naver.com/p/search/${q}`;
  document.getElementById('map-kakao').href = `https://map.kakao.com/link/search/${q}`;
  document.getElementById('map-tmap').href = `tmap://search?name=${q}`;
}

function renderParents(side, id) {
  document.getElementById(id).textContent = `${side.father} · ${side.mother}의 ${side.relation}`;
}

// 카카오톡 안 브라우저처럼 clipboard API가 막힌 곳에서는 예전 방식으로 한 번 더 시도한다.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = el('textarea', { readonly: '', style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function renderAccounts(side, id) {
  const box = document.getElementById(id);
  for (const a of side.accounts) {
    const row = el('div', { class: 'account' });
    const info = el('div');
    info.append(el('div', { class: 'who' }, a.label), el('div', {}, `${a.bank} ${a.number}`));
    const btn = el('button', { class: 'copy-btn', type: 'button' }, '복사');
    btn.addEventListener('click', async () => {
      showToast((await copyText(`${a.bank} ${a.number}`)) ? '복사했어요' : '길게 눌러 복사해 주세요');
    });
    row.append(info, btn);
    box.append(row);
  }
}

function renderGallery(config) {
  const photos = config.photos.gallery;
  const grid = document.getElementById('gallery');
  const lb = document.getElementById('lightbox');
  const img = lb.querySelector('img');
  const count = lb.querySelector('.lb-count');
  let index = 0;

  const show = (i) => {
    index = (i + photos.length) % photos.length;
    img.src = photos[index].src;
    count.textContent = `${index + 1} / ${photos.length}`;
  };
  const close = () => { lb.hidden = true; document.body.style.overflow = ''; };

  photos.forEach((p, i) => {
    const b = el('button', { type: 'button', 'aria-label': `사진 ${i + 1} 크게 보기` });
    b.append(el('img', { src: p.thumb, alt: '', loading: 'lazy' }));
    b.addEventListener('click', () => { show(i); lb.hidden = false; document.body.style.overflow = 'hidden'; });
    grid.append(b);
  });

  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', () => show(index - 1));
  lb.querySelector('.lb-next').addEventListener('click', () => show(index + 1));
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });
  let startX = null;
  lb.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (startX == null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
    startX = null;
  });
}

// 차수에 따라 달라지는 부분만. 서버 응답이 오면 다시 부른다.
export function applyStatus(status) {
  const wave2 = status.wave !== 1;
  document.body.dataset.wave = String(status.wave);
  document.getElementById('ways-tag').textContent = wave2 ? 'EXHIBITION' : 'TWO WAYS';
  document.getElementById('ways-title').textContent = wave2 ? '결혼전시로 초대합니다' : '이날은 두 가지로 함께하실 수 있어요';
}

// 서버를 기다리지 않고 바로 그린다(Apps Script 첫 응답은 몇 초 걸릴 수 있다).
export function renderPage(config) {
  document.querySelectorAll('[data-bind]').forEach((e) => { e.textContent = pick(config, e.dataset.bind) ?? ''; });
  document.querySelectorAll('img[data-src]').forEach((e) => {
    const src = pick(config, e.dataset.src);
    if (src) e.src = src;
    else e.hidden = true; // 아직 없는 그림(약도 등)은 칸을 숨긴다
  });

  renderCalendar(config);
  renderMap(config);
  renderParents(config.groom, 'groom-parents');
  renderParents(config.bride, 'bride-parents');
  renderAccounts(config.groom, 'accounts-groom');
  renderAccounts(config.bride, 'accounts-bride');
  renderGallery(config);
}
