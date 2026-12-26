// 본문 그리기. 하객이 쓴 글이 아니어도 값은 모두 textContent로 넣는다.
import { renderKakaoMap } from './kakao-map.js';
import { t } from './i18n.js';
import { daysUntil, ddayLabel, monthGrid } from './rules.js';

const pick = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

export function showToast(text) {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 1800);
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
  t(['일', '월', '화', '수', '목', '금', '토'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).forEach((w, i) => head.append(el('th', i === 0 ? { class: 'sun' } : {}, w)));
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

  // 달력 아래 손글씨로 D-128처럼. 예식이 지나면 숨긴다.
  const dday = document.getElementById('dday');
  dday.textContent = ddayLabel(daysUntil(config.eventDate, Date.now()));
  dday.hidden = !dday.textContent;
}

function renderMap(config) {
  const q = encodeURIComponent(config.venue.mapQuery || config.venue.address);
  document.getElementById('map-naver').href = `https://map.naver.com/p/search/${q}`;
  document.getElementById('map-kakao').href = `https://map.kakao.com/link/search/${q}`;
  document.getElementById('map-tmap').href = `tmap://search?name=${q}`;
}

const holdToCopy = () => t('길게 눌러 복사해 주세요', 'Press and hold to copy');

function renderAddressCopy() {
  document.getElementById('copy-address').addEventListener('click', async () => {
    const address = document.getElementById('venue-address').textContent; // 지금 보이는 말의 주소
    showToast((await copyText(address)) ? t('주소를 복사했어요', 'Address copied') : holdToCopy());
  });
}

function renderParents(side, id) {
  // 어머니 성함을 먼저 적는다(12/14 의신 결정).
  document.getElementById(id).textContent = t(
    `${side.mother} · ${side.father}의 ${side.relation}`,
    `${side.relation} of ${side.mother} & ${side.father}`,
  );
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
  box.querySelectorAll('.account').forEach((row) => row.remove());
  for (const a of side.accounts) {
    const row = el('div', { class: 'account' });
    const info = el('div');
    const line = el('div', {}, `${a.bank} `);
    line.append(el('span', { class: 'number' }, a.number)); // 줄이 바뀌어도 계좌번호는 끊기지 않게
    info.append(el('div', { class: 'who' }, a.label), line);
    const btn = el('button', { class: 'copy-btn', type: 'button' }, t('복사', 'Copy'));
    btn.addEventListener('click', async () => {
      showToast((await copyText(`${a.bank} ${a.number}`)) ? t('복사했어요', 'Copied') : holdToCopy());
    });
    row.append(info, btn);
    box.append(row);
  }
}

// 바꾼 말에 맞춰 사진 버튼의 화면 낭독 문구를 다시 적는다.
function labelPhotos() {
  const buttons = document.querySelectorAll('#gallery .slides button');
  buttons.forEach((b, i) => b.setAttribute('aria-label', t(`사진 ${i + 1} / ${buttons.length} 크게 보기`, `Enlarge photo ${i + 1} of ${buttons.length}`)));
}

// 후원할 곳: 로고를 누르면 고른 이유와 홈페이지 링크가 팝업으로 뜬다.
let openDonation = null; // 팝업이 열린 채 말을 바꿔도 그대로 이어지게 기억한다
function renderDonations(config) {
  const box = document.getElementById('donation-popup');
  const fill = () => {
    const d = config.donations[openDonation];
    box.querySelector('.donation-circle img').src = d.logo;
    box.querySelector('.donation-popup-name').textContent = d.name;
    box.querySelector('.donation-reason').textContent = d.reason;
    const link = box.querySelector('.donation-link');
    link.href = d.url;
    link.textContent = t('홈페이지 보기', 'Visit website');
  };
  const close = () => {
    const i = openDonation;
    openDonation = null;
    box.hidden = true;
    document.body.style.overflow = '';
    document.querySelectorAll('.donation-logo')[i]?.focus({ preventScroll: true });
  };
  document.getElementById('donations').replaceChildren(...config.donations.map((d, i) => {
    const btn = el('button', { class: 'donation-logo', type: 'button', 'aria-haspopup': 'dialog' });
    const circle = el('span', { class: 'donation-circle' });
    circle.append(el('img', { src: d.logo, alt: '' }));
    btn.append(circle, el('span', { class: 'donation-name' }, d.name));
    btn.addEventListener('click', () => {
      openDonation = i;
      fill();
      box.hidden = false;
      document.body.style.overflow = 'hidden';
      box.querySelector('.donation-close').focus({ preventScroll: true });
    });
    return btn;
  }));
  // 말을 바꿀 때마다 다시 불리므로, 겹쳐 쌓이지 않게 on…으로 단다
  box.querySelector('.donation-close').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
  box.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  if (openDonation != null) fill();
}

function renderGallery(config) {
  const photos = config.photos.gallery;
  const slider = document.getElementById('gallery');
  const slides = slider.querySelector('.slides');
  const sliderCount = slider.querySelector('.slider-count');
  const lb = document.getElementById('lightbox');
  const img = lb.querySelector('img');
  const count = lb.querySelector('.lb-count');
  let index = 0;

  const show = (i) => {
    index = (i + photos.length) % photos.length;
    img.src = photos[index].src;
    count.textContent = `${index + 1} / ${photos.length}`;
  };
  // 본문 사진: 처음엔 1번만 보이고, 손가락으로 좌우로 넘긴다. 누르면 크게 본다.
  const current = () => Math.round(slides.scrollLeft / slides.clientWidth) || 0;
  let target = null; // 화살표를 빠르게 여러 번 눌러도 한 장씩 더 가도록, 가는 중인 자리를 기억한다
  const goTo = (i) => {
    target = (i + photos.length) % photos.length;
    slides.scrollTo({ left: target * slides.clientWidth });
  };
  const updateCount = () => {
    if (target != null && Math.abs(slides.scrollLeft - target * slides.clientWidth) < 2) target = null;
    sliderCount.textContent = `${current() + 1} / ${photos.length}`;
  };
  slides.addEventListener('scroll', updateCount, { passive: true });
  slider.querySelector('.slider-prev').addEventListener('click', () => goTo((target ?? current()) - 1));
  slider.querySelector('.slider-next').addEventListener('click', () => goTo((target ?? current()) + 1));

  // 폰은 손가락으로 저절로 넘어간다. 컴퓨터 마우스로 끌 때만 직접 넘긴다.
  let drag = null;
  slides.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    drag = { x: e.clientX, left: slides.scrollLeft, moved: false };
    slides.style.scrollSnapType = 'none';
    slides.style.scrollBehavior = 'auto';
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) drag.moved = true;
    slides.scrollLeft = drag.left - dx;
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const from = Math.round(drag.left / slides.clientWidth);
    const moved = drag.moved;
    drag = null;
    slides.style.scrollSnapType = '';
    slides.style.scrollBehavior = '';
    const to = Math.abs(dx) > 40 ? from + (dx < 0 ? 1 : -1) : from;
    goTo(Math.min(Math.max(to, 0), photos.length - 1));
    if (moved) {
      // 끌고 난 뒤 따라오는 클릭으로 사진이 크게 열리지 않게 한다
      const stop = (ev) => ev.stopPropagation();
      slides.addEventListener('click', stop, { capture: true });
      setTimeout(() => slides.removeEventListener('click', stop, { capture: true }), 0);
    }
  });
  slides.addEventListener('dragstart', (e) => e.preventDefault());

  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = '';
    goTo(index); // 크게 보며 넘긴 자리에서 이어 보게
  };

  photos.forEach((p, i) => {
    const b = el('button', { type: 'button' });
    b.append(el('img', { src: p.medium, alt: '', loading: i === 0 ? 'eager' : 'lazy', decoding: 'async' }));
    b.addEventListener('click', () => { show(i); lb.hidden = false; document.body.style.overflow = 'hidden'; });
    slides.append(b);
  });
  updateCount();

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

// 보이는 섹션마다 바탕색을 번갈아 칠한다(차수에 따라 보이는 섹션 수가 달라서 그때그때 다시 칠한다).
function paintSections() {
  const shown = [...document.querySelectorAll('.page > section.section')].filter((sec) => getComputedStyle(sec).display !== 'none');
  let soft = false; // 표지는 기본 바탕
  shown.forEach((sec) => {
    if (!sec.classList.contains('cont')) soft = !soft; // .cont(인사말, 2부)는 앞 섹션과 같은 색으로 이어진다
    sec.classList.toggle('soft', soft);
  });
}

// 차수에 따라 달라지는 부분만(1차: 1부·2부 안내, 2차: 결혼전시 안내). 서버 응답이 오면 다시 부른다.
export function applyStatus(status) {
  document.body.dataset.wave = String(status.wave === 1 ? 1 : 2);
  paintSections();
}

// 서버를 기다리지 않고 바로 그린다(Apps Script 첫 응답은 몇 초 걸릴 수 있다).
export function renderPage(config) {
  document.querySelectorAll('img[data-src]').forEach((e) => {
    const src = pick(config, e.dataset.src);
    if (src) e.src = src;
    else e.hidden = true; // 아직 없는 그림(약도 등)은 칸을 숨긴다
  });

  renderMap(config);
  renderAddressCopy();
  renderKakaoMap(config, document.getElementById('kakao-map'));
  renderGallery(config);
  renderText(config);
}

// 말에 따라 달라지는 글자만. 한국어·영어를 바꿀 때마다 다시 부른다.
export function renderText(config) {
  document.querySelectorAll('[data-bind]').forEach((e) => { e.textContent = pick(config, e.dataset.bind) ?? ''; });
  renderCalendar(config);
  renderParents(config.groom, 'groom-parents');
  renderParents(config.bride, 'bride-parents');
  renderAccounts(config.groom, 'accounts-groom');
  renderAccounts(config.bride, 'accounts-bride');
  renderDonations(config);
  labelPhotos();
}
