// 표지 이름: 현민 → & → 의신 순서로 손글씨 쓰듯 한 획씩 나타난다.
// 원래 글씨는 자리와 화면 낭독을 위해 투명하게 남기고, 그 위에 같은 모양의 그림을 겹쳐 쓴다.
import { GLYPHS } from './name-glyphs.js';

const LETTER_SPACING = 40; // style.css .cover .names의 letter-spacing 0.04em과 같은 값
const PEN_WIDTH = 84;      // 글꼴 획(약 50)보다 넉넉해야 가장자리까지 드러난다
const TOTAL_MS = 3500;     // 이름 전체를 쓰는 시간(12/22 의신). 아래 값들은 이 안에서의 비율이다
const LIFT_MS = 35;        // 획과 획 사이, 펜을 떼는 시간
const WORD_GAP_MS = 120;   // 현민 / & / 의신 사이

// 획마다 시작 시각과 걸리는 시간. 긴 획일수록 오래 걸린다.
export function schedule(words, lengthOf) {
  const plan = [];
  let at = 0;
  words.forEach((word, w) => {
    if (w) at += WORD_GAP_MS;
    [...word].forEach((char, c) => {
      GLYPHS[char].strokes.forEach((d, s) => {
        const duration = Math.round(70 + lengthOf(d) * 0.15);
        plan.push({ word: w, char: c, stroke: s, delay: at, duration });
        at += duration + LIFT_MS;
      });
    });
  });
  const scale = TOTAL_MS / (at - LIFT_MS); // 마지막 획 뒤에는 펜을 떼는 시간이 없다
  for (const p of plan) {
    p.delay *= scale;
    p.duration *= scale;
  }
  return { plan, total: TOTAL_MS };
}

function svg(tag, attrs, parent) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
}

// 영어 이름은 왼쪽에서 오른쪽으로 써지듯 드러난다(style.css .names-en). 다 쓰면 표시를 걷어, 말을 바꿔도 다시 써지지 않는다.
function writeEnglish(root = document.querySelector('.cover .names-en')) {
  root?.classList.add('writing');
  setTimeout(() => root?.classList.replace('writing', 'written'), TOTAL_MS + 200);
}

// 바로 쓰지 않고 빈칸으로 준비만 한다. 돌려주는 함수를 부르면 쓰기 시작한다.
export function initNames(root = document.querySelector('.cover .names')) {
  const spans = root ? [...root.children] : [];
  const words = spans.map((s) => s.textContent);
  const known = words.length > 0 && words.every((w) => [...w].every((ch) => GLYPHS[ch]));
  // 동작 줄이기를 켰거나, 이름을 고쳐 획순이 없는 글자가 있으면 그냥 글씨로 둔다.
  if (!known || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root?.classList.add('ready');
    return () => writeEnglish();
  }

  const pens = new Map();
  const masked = [];
  spans.forEach((span, w) => {
    const chars = [...words[w]];
    const width = chars.reduce((sum, ch) => sum + GLYPHS[ch].width + LETTER_SPACING, 0);
    const art = svg('svg', { viewBox: `0 -760 ${width} 1000`, 'aria-hidden': 'true' });
    art.style.width = `${width / 1000}em`;
    let x = 0;
    chars.forEach((ch, c) => {
      const id = `name-pen-${w}-${c}`;
      const g = svg('g', { transform: `translate(${x} 0)` }, art);
      const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: -50, y: -800, width: 950, height: 1050 }, g);
      GLYPHS[ch].strokes.forEach((d, s) => {
        pens.set(`${w}-${c}-${s}`, svg('path', { d, class: 'pen', 'stroke-width': PEN_WIDTH }, mask));
      });
      const ink = svg('g', { mask: `url(#${id})` }, g);
      svg('path', { d: GLYPHS[ch].outline, transform: 'scale(1 -1)' }, ink);
      masked.push(ink);
      x += GLYPHS[ch].width + LETTER_SPACING;
    });
    span.append(art);
  });
  root.classList.add('ready', 'drawn');

  const ruler = svg('path', {});
  const { plan, total } = schedule(words, (d) => { ruler.setAttribute('d', d); return ruler.getTotalLength(); });
  for (const p of plan) {
    const pen = pens.get(`${p.word}-${p.char}-${p.stroke}`);
    const length = Math.ceil(pen.getTotalLength()) + 1;
    pen.style.strokeDasharray = `${length} ${length * 2}`;
    pen.style.strokeDashoffset = length;
    pen.style.animationDelay = `${p.delay}ms`;
    pen.style.animationDuration = `${p.duration}ms`;
  }

  return () => {
    writeEnglish();
    root.classList.add('writing');
    // 다 쓰면 가리개를 걷어 온전한 글씨를 남긴다.
    setTimeout(() => masked.forEach((ink) => ink.removeAttribute('mask')), total + 200);
  };
}
