import test from 'node:test';
import assert from 'node:assert/strict';
import { createEndWatcher } from '../site/js/rules.js';

test('맨 아래까지 내리면 한 번만 알림', () => {
  const reached = createEndWatcher();
  assert.equal(reached(100, 700, 5000), false);
  assert.equal(reached(4000, 700, 5000), false);
  assert.equal(reached(4296, 700, 5000), true); // 몇 px 모자라도 맨 아래로 본다
  assert.equal(reached(3000, 700, 5000), false);
  assert.equal(reached(4300, 700, 5000), false);
});

test('새로 고침으로 맨 아래에서 시작하면 바로 알리지 않음', () => {
  const reached = createEndWatcher();
  assert.equal(reached(4300, 700, 5000), false);
  assert.equal(reached(4000, 700, 5000), false);
  assert.equal(reached(4300, 700, 5000), true);
});
