// 한국어·영어 바꾸기. 처음은 한국어이고, 왼쪽 위 둥근 버튼으로 새로 고치지 않고 바꾼다(음악과 적던 회신이 이어지게).
// 주소에 ?lang=en을 붙여 보내면 처음부터 영어로 열린다.
import { EN } from '../en.js';

let lang = 'ko';
const listeners = [];

export const getLang = () => lang;
export const t = (ko, en) => (lang === 'en' ? en : ko);
export const onLangChange = (fn) => listeners.push(fn);

// 주소에 적힌 말이 먼저, 다음이 지난번에 고른 말, 없으면 한국어.
export function firstLang(search, saved) {
  const asked = new URLSearchParams(search).get('lang');
  return [asked, saved].find((v) => v === 'ko' || v === 'en') ?? 'ko';
}

// en에 적힌 값만 덮어쓴다. 배열(계좌)은 같은 자리끼리 합쳐, 계좌번호는 한 번만 적어도 된다.
export function mergeConfig(base, over) {
  if (over === undefined) return base;
  if (Array.isArray(base)) return base.map((v, i) => mergeConfig(v, over[i]));
  if (base === null || typeof base !== 'object') return over;
  const out = { ...base };
  for (const k of Object.keys(over)) out[k] = mergeConfig(base[k], over[k]);
  return out;
}

export const localConfig = (config) => (lang === 'en' ? mergeConfig(config, config.en) : config);

// 한국어 원문은 처음 바꿀 때 index.html에서 읽어 기억해 둔다.
const originals = new Map();
function swap(attr, read, write) {
  document.querySelectorAll(`[${attr}]`).forEach((e) => {
    const id = originals.get(e) ?? {};
    id[attr] ??= read(e);
    originals.set(e, id);
    write(e, lang === 'en' ? EN[e.getAttribute(attr)] : id[attr]);
  });
}

function applyLang() {
  document.documentElement.lang = lang;
  swap('data-t', (e) => e.textContent, (e, v) => { e.textContent = v; });
  for (const [attr, target] of [['data-t-label', 'aria-label'], ['data-t-alt', 'alt']]) {
    swap(attr, (e) => e.getAttribute(target), (e, v) => e.setAttribute(target, v));
  }
}

function remember(value) {
  try { localStorage.setItem('lang', value); } catch { /* 저장이 막힌 브라우저에서는 이번에만 바뀐다 */ }
}

function savedLang() {
  try { return localStorage.getItem('lang'); } catch { return null; }
}

export function initLang() {
  lang = firstLang(location.search, savedLang());
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lang-btn';
  const show = () => {
    applyLang();
    btn.textContent = t('EN', 'KO');
    btn.lang = t('en', 'ko');
    btn.setAttribute('aria-label', t('View in English', '한국어로 보기'));
  };
  show();
  btn.addEventListener('click', () => {
    lang = t('en', 'ko');
    remember(lang);
    show();
    listeners.forEach((fn) => fn());
  });
  document.body.append(btn);
}
