import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createArrivalWatcher } from '../site/js/rules.js';

// 첫 값은 화면 위에서 잰 프로필 구역의 위치, 둘째 값은 화면 높이
test('프로필 구역이 화면 가운데까지 올라오면 한 번만 알림', () => {
  const arrived = createArrivalWatcher();
  assert.equal(arrived(2000, 700), false);
  assert.equal(arrived(500, 700), false);
  assert.equal(arrived(350, 700), true);
  assert.equal(arrived(900, 700), false);
  assert.equal(arrived(100, 700), false);
});

test('빠르게 지나쳐도 알림', () => {
  const arrived = createArrivalWatcher();
  assert.equal(arrived(2000, 700), false);
  assert.equal(arrived(-1500, 700), true);
});

test('새로 고침으로 프로필 아래에서 시작하면 바로 알리지 않음', () => {
  const arrived = createArrivalWatcher();
  assert.equal(arrived(-300, 700), false);
  assert.equal(arrived(800, 700), false);
  assert.equal(arrived(300, 700), true);
});

test('본문에 프로필 구역과, 차수마다 누를 수 있는 참석 여부 등록 버튼이 있음', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/<section class="section" id="profile">/g)?.length, 1);
  assert.equal(html.match(/<button type="button" class="rsvp-inline" data-t="rsvp.button">참석 여부 등록<\/button>/g)?.length, 2);
});
