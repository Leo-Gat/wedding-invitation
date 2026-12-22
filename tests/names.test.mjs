import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schedule } from '../site/js/names.js';
import { GLYPHS } from '../site/js/name-glyphs.js';

const WORDS = ['현민', '&', '의신'];

test('표지 이름의 모든 글자에 획순이 있다', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const names = html.match(/<p class="names">(.*?)<\/p>/)[1].replace(/<[^>]+>/g, '').replace('&amp;', '&');
  assert.equal(names, WORDS.join(''));
  for (const ch of names) assert.ok(GLYPHS[ch]?.strokes.length, ch);
});

test('이름은 현민 → & → 의신 순서로, 획이 겹치지 않게 써진다', () => {
  const { plan, total } = schedule(WORDS, () => 400);
  const order = plan.map((p) => p.word * 100 + p.char * 10 + p.stroke);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].delay >= plan[i - 1].delay + plan[i - 1].duration - 0.001);
  assert.equal(total, 3000);
  assert.ok(Math.abs(plan.at(-1).delay + plan.at(-1).duration - 3000) < 0.001);
});
