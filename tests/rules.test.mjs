import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choicesFor, fieldsFor, toPayload, daysUntil, monthGrid, reasonMessage } from '../site/js/rules.js';

test('choicesFor: 1차·열림만 세 갈래', () => {
  assert.deepEqual(choicesFor({ wave: 1, performanceOpen: true }), ['performance', 'exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 1, performanceOpen: false }), ['exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 2, performanceOpen: true }), ['exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 2, performanceOpen: false }), ['exhibition', 'absent']);
});

test('fieldsFor: 참석마다 펼칠 칸', () => {
  assert.deepEqual(fieldsFor('performance'), ['side', 'name', 'count', 'meal', 'mealCount', 'phone']);
  assert.deepEqual(fieldsFor('exhibition'), ['side', 'name', 'count', 'entryTime', 'meal', 'mealCount', 'phone']);
  assert.deepEqual(fieldsFor('absent'), ['side', 'name']);
});

test('toPayload: 불참이면 인원·식사·입장 시각을 버림', () => {
  const p = toPayload({ attend: 'absent', side: 'groom', name: '김', count: '3', meal: true, mealCount: '3', entryTime: '16:00', phone: '010' }, 'resp-12345678', 'KEY');
  assert.deepEqual(p, { action: 'rsvp', key: 'KEY', respondentId: 'resp-12345678', attend: 'absent', side: 'groom', name: '김' });
});

test('toPayload: 숫자 칸은 숫자로, 식사 안 하심이면 식사 인원 없음', () => {
  const p = toPayload({ attend: 'performance', side: 'bride', name: '이', count: '2', meal: false, mealCount: '2', entryTime: '16:00', phone: '' }, 'resp-12345678', '');
  assert.deepEqual(p, { action: 'rsvp', key: '', respondentId: 'resp-12345678', attend: 'performance', side: 'bride', name: '이', count: 2, meal: false, phone: '' });
  const e = toPayload({ attend: 'exhibition', side: 'bride', name: '이', count: '3', meal: true, mealCount: '1', entryTime: '16:30', phone: '' }, 'resp-12345678', '');
  assert.equal(e.entryTime, '16:30');
  assert.equal(e.mealCount, 1);
  assert.equal(e.count, 3);
});

test('daysUntil: KST 날짜 기준', () => {
  assert.equal(daysUntil('2027-04-24', Date.parse('2026-12-13T12:00:00+09:00')), 132);
  assert.equal(daysUntil('2027-04-24', Date.parse('2026-12-13T23:30:00+09:00')), 132);
  assert.equal(daysUntil('2027-04-24', Date.parse('2027-04-23T15:30:00Z')), 0); // 4/24 00:30 KST
  assert.equal(daysUntil('2027-04-24', Date.parse('2027-04-25T09:00:00+09:00')), -1);
});

test('monthGrid: 2027년 4월은 목요일에 시작', () => {
  const g = monthGrid(2027, 4);
  assert.deepEqual(g[0], [null, null, null, null, 1, 2, 3]);
  assert.deepEqual(g[3], [18, 19, 20, 21, 22, 23, 24]);
  assert.deepEqual(g[g.length - 1], [25, 26, 27, 28, 29, 30, null]);
});

test('reasonMessage: 2차에는 "마감"이 나오지 않음', () => {
  for (const r of ['full', 'closed', 'network', 'invalid', 'unknown']) {
    assert.ok(!reasonMessage(r, 2).includes('마감'), r);
    assert.ok(!reasonMessage(r, 2, 'attend').includes('마감'), r);
  }
});

test('reasonMessage: 1차 정원·기간 안내와 칸별 문구', () => {
  assert.equal(reasonMessage('full', 1), '공연 자리가 모두 찼어요. 결혼전시로 함께해 주시겠어요?');
  assert.match(reasonMessage('closed', 1), /2월 24일/);
  assert.equal(reasonMessage('network', 1), '연결이 잠시 불안해요. 다시 보내 주세요.');
  assert.match(reasonMessage('invalid', 1, 'mealCount'), /식사 인원/);
  assert.match(reasonMessage('invalid', 1, 'name'), /성함/);
});

test('reasonMessage: 이미 공연 자리가 있는 손님에게는 자리가 그대로라고 알림', () => {
  const prev = { attend: 'performance', count: 3 };
  for (const r of ['full', 'closed']) {
    const m = reasonMessage(r, 1, undefined, prev);
    assert.equal(m, '지금 공연 인원 3명은 그대로예요. 더 늘릴 자리는 없어요.');
  }
  assert.match(reasonMessage('full', 1, undefined, { attend: 'exhibition', count: 2 }), /결혼전시로/);
});
