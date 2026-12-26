import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTEND_LABEL, choicesFor, fieldsFor, toPayload, daysUntil, ddayLabel, monthGrid, reasonMessage, reasonMessageEn } from '../site/js/rules.js';

test('choicesFor: 1차는 정원이 차도 세 갈래(공연은 버튼만 닫힘)', () => {
  assert.deepEqual(choicesFor({ wave: 1, performanceOpen: true }), ['performance', 'exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 1, performanceOpen: false }), ['performance', 'exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 2, performanceOpen: true }), ['exhibition', 'absent']);
  assert.deepEqual(choicesFor({ wave: 2, performanceOpen: false }), ['exhibition', 'absent']);
});

test('fieldsFor: 공연은 참석 인원과 식사 인원을, 전시는 식사 인원만 물음', () => {
  assert.deepEqual(fieldsFor('performance'), ['side', 'name', 'phone', 'count', 'meal', 'mealCount']);
  assert.deepEqual(fieldsFor('exhibition'), ['side', 'entryTime', 'name', 'phone', 'meal', 'mealCount']);
  assert.deepEqual(fieldsFor('absent'), ['side', 'name', 'phone']);
});

test('ATTEND_LABEL: 불참은 짧게 "불참석"', () => {
  assert.equal(ATTEND_LABEL.absent, '불참석');
});

test('toPayload: 불참이면 인원·식사·입장 시각을 버림', () => {
  const p = toPayload({ attend: 'absent', side: 'groom', name: '김', count: '3', meal: true, mealCount: '3', entryTime: '16:00', phone: '01012345678' }, 'resp-12345678', 'KEY');
  assert.deepEqual(p, { action: 'rsvp', key: 'KEY', respondentId: 'resp-12345678', attend: 'absent', side: 'groom', name: '김', phone: '01012345678' });
});

test('toPayload: 공연은 참석 인원과 식사 인원을 따로 보냄', () => {
  const p = toPayload({ attend: 'performance', side: 'bride', name: '이', count: '4', meal: true, mealCount: '3', phone: '' }, 'resp-12345678', '');
  assert.equal(p.count, 4);
  assert.equal(p.mealCount, 3);
});

test('toPayload: 숫자 칸은 숫자로, 식사 안 하심이면 식사 인원 없음', () => {
  const p = toPayload({ attend: 'performance', side: 'bride', name: '이', count: '2', meal: false, mealCount: '2', entryTime: '16:00', phone: '' }, 'resp-12345678', '');
  assert.deepEqual(p, { action: 'rsvp', key: '', respondentId: 'resp-12345678', attend: 'performance', side: 'bride', name: '이', count: 2, meal: false, phone: '' });
  const e = toPayload({ attend: 'exhibition', side: 'bride', name: '이', count: '', meal: true, mealCount: '3', entryTime: '16:30', phone: '' }, 'resp-12345678', '');
  assert.equal(e.entryTime, '16:30');
  assert.equal(e.mealCount, 3);
  assert.equal(e.count, 3); // 예전 서버도 받게 식사 인원만큼. 새 서버는 1명으로 센다
  const n = toPayload({ attend: 'exhibition', side: 'bride', name: '이', count: '5', meal: false, mealCount: '3', entryTime: '16:20', phone: '' }, 'resp-12345678', '');
  assert.equal(n.count, 1);
  assert.equal('mealCount' in n, false);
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
  for (const r of ['full', 'network', 'invalid', 'unknown']) {
    assert.ok(!reasonMessage(r, 2).includes('마감'), r);
    assert.ok(!reasonMessage(r, 2, 'attend').includes('마감'), r);
  }
});

test('reasonMessage: 1차 정원 안내와 칸별 문구', () => {
  assert.equal(reasonMessage('full', 1), '공연 자리가 모두 찼어요. 결혼전시로 함께해 주시겠어요?');
  assert.equal(reasonMessage('network', 1), '연결이 잠시 불안해요. 다시 보내 주세요.');
  assert.match(reasonMessage('invalid', 1, 'mealCount'), /식사 인원/);
  assert.match(reasonMessage('invalid', 1, 'name'), /성함/);
  assert.equal(reasonMessage('invalid', 1, 'phone'), '전화번호를 숫자로 적어 주세요.');
});

test('reasonMessage: 이미 공연 자리가 있는 손님에게는 자리가 그대로라고 알림', () => {
  const prev = { attend: 'performance', count: 3 };
  for (const left of [undefined, 0, 3]) {
    assert.equal(reasonMessage('full', 1, undefined, prev, left), '지금 공연 인원 3명은 그대로예요. 더 늘릴 자리는 없어요.');
  }
  assert.match(reasonMessage('full', 1, undefined, prev, 5), /5명까지/);
  assert.match(reasonMessage('full', 1, undefined, { attend: 'exhibition', count: 2 }), /결혼전시로/);
});

test('ddayLabel: 남은 날은 D-숫자, 당일은 D-Day, 지나면 빈칸', () => {
  assert.equal(ddayLabel(128), 'D-128');
  assert.equal(ddayLabel(1), 'D-1');
  assert.equal(ddayLabel(0), 'D-Day');
  assert.equal(ddayLabel(-1), '');
});

test('reasonMessage: 전시 시각이 찼거나 공연 자리가 모자랄 때', () => {
  assert.match(reasonMessage('full', 2, 'entryTime'), /모두 찼어요/);
  assert.match(reasonMessage('full', 1, undefined, null, 1), /1명까지/);
});

test('reasonMessage: 전시까지 모두 찼으면 다른 시각이나 전시를 권하지 않음', () => {
  assert.equal(reasonMessage('full', 2, 'entryTime', null, 0, true), '방금 전시 자리가 모두 찼어요.');
  assert.equal(reasonMessage('full', 1, undefined, null, 0, true), '공연 자리가 모두 찼어요.');
  assert.doesNotMatch(reasonMessageEn('full', 2, 'entryTime', null, 0, true), /another time/);
  assert.doesNotMatch(reasonMessageEn('full', 1, undefined, null, 0, true), /exhibition/);
});
