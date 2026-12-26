import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';
import { ENTRY_TIMES, performanceClosed, exhibitionClosed, closedTimes, missingField, startForm, toPayload } from '../site/js/rules.js';

test('performanceClosed: 정원이 차면 닫히되, 이미 공연을 고른 손님에게는 열려 있음', () => {
  const full = { wave: 1, performanceOpen: false };
  assert.equal(performanceClosed(full, null), true);
  assert.equal(performanceClosed(full, { attend: 'exhibition' }), true);
  assert.equal(performanceClosed(full, { attend: 'performance', count: 2 }), false);
  assert.equal(performanceClosed({ wave: 1, performanceOpen: true }, null), false);
  assert.equal(performanceClosed({ wave: 2, performanceOpen: false }, null), false);
});

test('closedTimes: 찬 시각만 닫고 자기가 고른 시각은 열어 둠. 옛 서버 답(fullTimes 없음)이면 모두 열림', () => {
  const status = { wave: 2, performanceOpen: false, fullTimes: ['16:00', '16:20'] };
  assert.deepEqual(closedTimes(status, null), ['16:00', '16:20']);
  assert.deepEqual(closedTimes(status, { attend: 'exhibition', entryTime: '16:20' }), ['16:00']);
  assert.deepEqual(closedTimes({ wave: 2, performanceOpen: false }, null), []);
});

test('exhibitionClosed: 네 시각이 모두 차야 닫히고, 이미 전시를 고른 손님에게는 열려 있음', () => {
  const full = { wave: 2, performanceOpen: false, fullTimes: [...ENTRY_TIMES] };
  assert.equal(exhibitionClosed(full, null), true);
  assert.equal(exhibitionClosed({ ...full, wave: 1 }, { attend: 'performance', count: 2 }), true);
  assert.equal(exhibitionClosed(full, { attend: 'exhibition', entryTime: '16:20' }), false);
  assert.equal(exhibitionClosed({ ...full, fullTimes: ENTRY_TIMES.slice(1) }, null), false);
  assert.equal(exhibitionClosed({ wave: 2, performanceOpen: false }, null), false);
});

test('missingField: 보내기 전에 빠진 칸을 순서대로 알려 줌', () => {
  const base = { attend: 'exhibition', side: 'groom', name: '김', count: 2, meal: true, mealCount: 2, entryTime: '16:00', phone: '010-1234-5678' };
  const show = base;
  const perf = { ...base, attend: 'performance', entryTime: null };
  assert.equal(missingField({ ...base, attend: null }), 'attend');
  assert.equal(missingField({ ...base, side: null }), 'side');
  assert.equal(missingField({ ...base, entryTime: null }), 'entryTime');
  assert.equal(missingField({ ...base, name: '  ' }), 'name');
  assert.equal(missingField({ ...base, meal: null }), 'meal');
  for (const bad of ['', '0', '11', '2.5']) {
    assert.equal(missingField({ ...perf, count: bad }), 'count', bad);
    assert.equal(missingField({ ...show, mealCount: bad }), 'mealCount', bad);
    assert.equal(missingField({ ...show, meal: false, mealCount: bad }), null, bad); // 미예정이면 식사 인원을 보지 않음
  }
  assert.equal(missingField({ ...perf, count: '3' }), null);
  assert.equal(missingField({ ...perf, mealCount: '3' }), 'mealOver');
  assert.equal(missingField({ ...show, count: '', mealCount: '3' }), null); // 전시는 참석 인원을 묻지 않음
  assert.equal(missingField({ ...base, phone: '010-12' }), 'phone');
  assert.equal(missingField(base), null);
  assert.equal(missingField({ attend: 'absent', side: 'bride', name: '이', phone: '01012345678', meal: null, entryTime: null }), null);
  assert.equal(missingField({ ...base, attend: 'performance', entryTime: null }), null);
});

test('missingField: 전화번호는 선택, 적었다면 형식을 봄(숫자만 적어도 됨)', () => {
  const base = { side: 'groom', name: '김', count: 2, meal: true, mealCount: 2, entryTime: '16:00' };
  for (const attend of ['performance', 'exhibition', 'absent']) {
    assert.equal(missingField({ ...base, attend, phone: '' }), null, attend);
    assert.equal(missingField({ ...base, attend }), null, attend);
    assert.equal(missingField({ ...base, attend, phone: '01012345678' }), null, attend);
    assert.equal(missingField({ ...base, attend, phone: '010-12' }), 'phone', attend);
  }
});

test('startForm: 지난 회신은 되살리되 성함 칸은 비워 둠', () => {
  assert.deepEqual(startForm(null), { attend: null, side: null, name: '', phone: '', count: '', meal: null, mealCount: '', entryTime: null });
  const f = startForm({ attend: 'exhibition', side: 'bride', name: '아무개', phone: '01012345678', count: 2, meal: true, entryTime: '16:30' });
  assert.equal(f.name, '');
  assert.equal(f.attend, 'exhibition');
  assert.equal(f.count, 2);
  assert.equal(f.mealCount, 2); // 식사 인원을 따로 묻기 전의 회신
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
