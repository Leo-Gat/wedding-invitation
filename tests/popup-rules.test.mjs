import { test } from 'node:test';
import assert from 'node:assert/strict';
import { popupChoices, nextMealCount, missingField } from '../site/js/rules.js';

test('popupChoices: 이미 공연을 고른 1차 손님은 닫혀도 공연 버튼이 남음(인원 줄이기·식사 고치기용)', () => {
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: false }, 'performance'), ['performance', 'exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: false }, 'exhibition'), ['exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 2, performanceOpen: false }, 'performance'), ['exhibition', 'absent']);
  assert.deepEqual(popupChoices({ wave: 1, performanceOpen: true }, null), ['performance', 'exhibition', 'absent']);
});

test('nextMealCount: 손대지 않았으면 인원을 따라가고, 손댔으면 인원 이하로만 줄임', () => {
  assert.equal(nextMealCount({ mealCount: 2, mealTouched: false }, 4), 4);
  assert.equal(nextMealCount({ mealCount: 2, mealTouched: true }, 4), 2);
  assert.equal(nextMealCount({ mealCount: 3, mealTouched: true }, 1), 1);
});

test('missingField: 보내기 전에 빠진 칸을 순서대로 알려 줌', () => {
  const base = { attend: 'exhibition', side: 'groom', name: '김', count: 2, meal: true, mealCount: 2, entryTime: '16:00', phone: '' };
  assert.equal(missingField({ ...base, attend: null }), 'attend');
  assert.equal(missingField({ ...base, side: null }), 'side');
  assert.equal(missingField({ ...base, name: '  ' }), 'name');
  assert.equal(missingField({ ...base, meal: null }), 'meal');
  assert.equal(missingField({ ...base, entryTime: null }), 'entryTime');
  assert.equal(missingField({ ...base, phone: '010-12' }), 'phone');
  assert.equal(missingField(base), null);
  assert.equal(missingField({ attend: 'absent', side: 'bride', name: '이', meal: null, entryTime: null }), null);
  assert.equal(missingField({ ...base, attend: 'performance', entryTime: null }), null);
});
