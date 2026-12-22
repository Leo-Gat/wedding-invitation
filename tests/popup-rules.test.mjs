import { test } from 'node:test';
import assert from 'node:assert/strict';
import { popupChoices, missingField } from '../site/js/rules.js';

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
  assert.equal(missingField({ attend: 'absent', side: 'bride', name: '이', meal: null, entryTime: null }), null);
  assert.equal(missingField({ ...base, attend: 'performance', entryTime: null }), null);
});

test('missingField: 공연·전시는 전화번호가 필수, 불참은 묻지 않음', () => {
  const base = { side: 'groom', name: '김', count: 2, meal: true, entryTime: '16:00' };
  for (const attend of ['performance', 'exhibition']) {
    assert.equal(missingField({ ...base, attend, phone: '' }), 'phone', attend);
    assert.equal(missingField({ ...base, attend, phone: '   ' }), 'phone', attend);
    assert.equal(missingField({ ...base, attend }), 'phone', attend);
    assert.equal(missingField({ ...base, attend, phone: '01012345678' }), null, attend);
  }
  assert.equal(missingField({ ...base, attend: 'absent', phone: '' }), null);
});
