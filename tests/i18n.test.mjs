import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN } from '../site/en.js';
import { CONFIG } from '../site/config.js';
import { firstLang, mergeConfig } from '../site/js/i18n.js';
import { ATTEND_LABEL, ATTEND_LABEL_EN, reasonMessage, reasonMessageEn, ddayLabel } from '../site/js/rules.js';

const HANGUL = /[가-힣]/;
const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');

test('index.html의 모든 문구 이름에 영어가 있고, 안 쓰는 영어는 없다', () => {
  const used = new Set([...html.matchAll(/ data-t(?:-label|-alt)?="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), Object.keys(EN).sort());
});

test('index.html 본문의 한글에는 모두 영어 짝이 있다', () => {
  const body = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '').replace(/<p class="names">.*?<\/p>/, '');
  for (const [, attrs, text] of body.matchAll(/<([^>]+)>([^<]*)/g)) {
    if (HANGUL.test(text)) assert.match(attrs, / data-t="/, text);
    if (/aria-label="[^"]*[가-힣]/.test(attrs)) assert.match(attrs, / data-t-label="/, attrs);
    if (/alt="[^"]*[가-힣]/.test(attrs)) assert.match(attrs, / data-t-alt="/, attrs);
  }
});

test('영어 문구에 한글이 섞이지 않는다(내비게이션 검색어만 예외)', () => {
  for (const [k, v] of Object.entries(EN)) assert.ok(!HANGUL.test(v.replace('서울시 어울림플라자', '')), k);
});

test('firstLang: 주소 → 지난 선택 → 한국어', () => {
  assert.equal(firstLang('', null), 'ko');
  assert.equal(firstLang('', 'en'), 'en');
  assert.equal(firstLang('?k=test&lang=en', 'ko'), 'en');
  assert.equal(firstLang('?lang=fr', null), 'ko');
});

test('mergeConfig: 영어 값만 덮고 계좌번호·사진은 그대로', () => {
  const en = mergeConfig(CONFIG, CONFIG.en);
  assert.equal(en.bride.name, CONFIG.en.bride.name);
  assert.equal(en.bride.accounts[0].number, CONFIG.bride.accounts[0].number);
  assert.equal(en.bride.accounts.length, CONFIG.bride.accounts.length);
  assert.deepEqual(en.photos, CONFIG.photos);
  assert.equal(CONFIG.bride.name, '이현민');
});

test('영어 규칙 문구: 한국어와 같은 경우를 모두 다루고 한글이 없다', () => {
  assert.deepEqual(Object.keys(ATTEND_LABEL_EN), Object.keys(ATTEND_LABEL));
  const prev = { attend: 'performance', count: 3 };
  for (const wave of [1, 2]) for (const reason of ['full', 'closed', 'network', 'invalid', 'unknown']) {
    for (const field of [undefined, 'attend', 'side', 'name', 'count', 'meal', 'mealCount', 'entryTime', 'phone', 'message']) {
      for (const p of [undefined, prev]) {
        assert.ok(!HANGUL.test(reasonMessageEn(reason, wave, field, p)));
        const generic = (m, again) => m === again;
        assert.equal(generic(reasonMessageEn(reason, wave, field, p), reasonMessageEn('unknown')), generic(reasonMessage(reason, wave, field, p), reasonMessage('unknown')));
      }
    }
  }
  assert.equal(ddayLabel(121, 'en'), '121 days to go');
  assert.equal(ddayLabel(1, 'en'), '1 day to go');
  assert.equal(ddayLabel(0, 'en'), 'Today');
  assert.equal(ddayLabel(-1, 'en'), '');
});
