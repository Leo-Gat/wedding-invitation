import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';
import { ENTRY_TIMES, popupChoices, missingField, startForm, toPayload } from '../site/js/rules.js';

test('popupChoices: 이미 공연을 고른 1차 손님은 닫혀도 공연 버튼이 남음(인원 줄이기·식사 고치기용)', () => {
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: false }, 'performance'), ['performance', 'exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: false }, 'exhibition'), ['exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 2, performanceOpen: false }, 'performance'), ['exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: true }, null), ['performance', 'exhibition', 'absent']);
});

test('missingField: 보내기 전에 빠진 칸을 순서대로 알려 줌', () => {
  const base = { attend: 'exhibition', side: 'groom', name: '김', count: 2, meal: true, entryTime: '16:00', phone: '010-1234-5678' };
  assert.equal(missingField({ ...base, attend: null }), 'attend');
  assert.equal(missingField({ ...base, side: null }), 'side');
  assert.equal(missingField({ ...base, entryTime: null }), 'entryTime');
  assert.equal(missingField({ ...base, name: '  ' }), 'name');
  assert.equal(missingField({ ...base, meal: null }), 'meal');
  assert.equal(missingField({ ...base, count: '' }), 'count');
  assert.equal(missingField({ ...base, count: '0' }), 'count');
  assert.equal(missingField({ ...base, count: '11' }), 'count');
  assert.equal(missingField({ ...base, count: '2.5' }), 'count');
  assert.equal(missingField({ ...base, count: '3' }), null);
  assert.equal(missingField({ ...base, phone: '010-12' }), 'phone');
  assert.equal(missingField(base), null);
  assert.equal(missingField({ attend: 'absent', side: 'bride', name: '이', phone: '01012345678', meal: null, entryTime: null }), null);
  assert.equal(missingField({ ...base, attend: 'performance', entryTime: null }), null);
});

test('missingField: 전화번호는 선택, 적었다면 형식을 봄(숫자만 적어도 됨)', () => {
  const base = { side: 'groom', name: '김', count: 2, meal: true, entryTime: '16:00' };
  for (const attend of ['performance', 'exhibition', 'absent']) {
    assert.equal(missingField({ ...base, attend, phone: '' }), null, attend);
    assert.equal(missingField({ ...base, attend }), null, attend);
    assert.equal(missingField({ ...base, attend, phone: '01012345678' }), null, attend);
    assert.equal(missingField({ ...base, attend, phone: '010-12' }), 'phone', attend);
  }
});

test('startForm: 지난 회신은 되살리되 성함 칸은 비워 둠', () => {
  assert.deepEqual(startForm(null), { attend: null, side: null, name: '', phone: '', count: '', meal: null, entryTime: null });
  const f = startForm({ attend: 'exhibition', side: 'bride', name: '아무개', phone: '01012345678', count: 2, meal: true, entryTime: '16:30' });
  assert.equal(f.name, '');
  assert.equal(f.attend, 'exhibition');
  assert.equal(f.count, 2);
  assert.equal(f.entryTime, null); // 없어진 4:30은 다시 고르게
  assert.equal(startForm({ attend: 'exhibition', entryTime: '16:40' }).entryTime, '16:40');
});

test('해외 전화번호: +는 00으로 바꿔 서버가 받는 모양으로 보냄', () => {
  const form = { attend: 'absent', side: 'bride', name: 'Kim', phone: '+1 (415) 555-1234' };
  assert.equal(missingField(form), null);
  assert.equal(toPayload(form, 'id', '').phone, '0014155551234');
  assert.equal(toPayload({ ...form, phone: '010-1234-5678' }, 'id', '').phone, '010-1234-5678');
  assert.equal(missingField({ ...form, phone: '+1 23' }), 'phone');
});

test('화면의 입장 시각은 모두 서버가 받는 시각이다', () => {
  const server = loadGs('apps-script/Logic.gs').ENTRY_TIMES;
  for (const time of ENTRY_TIMES) assert.ok(server.includes(time), time);
  assert.equal(server.length, ENTRY_TIMES.length);
});
