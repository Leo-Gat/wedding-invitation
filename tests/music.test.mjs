import test from 'node:test';
import assert from 'node:assert/strict';
import { createAway } from '../site/js/music.js';

const fakeAudio = (paused) => ({ paused, async play() { this.paused = false; }, pause() { this.paused = true; } });

test('음악: 틀어 둔 채 다른 앱으로 나가면 멈추고, 돌아오면 이어짐', () => {
  const audio = fakeAudio(false);
  const away = createAway(audio);
  away(true);
  assert.equal(audio.paused, true);
  away(false);
  assert.equal(audio.paused, false);
});

test('음악: 틀지 않았거나 꺼 둔 노래는 돌아와도 나오지 않음', () => {
  const audio = fakeAudio(true);
  const away = createAway(audio);
  away(true);
  away(false);
  assert.equal(audio.paused, true);
  audio.play();
  away(true);
  away(false);
  audio.pause(); // 돌아온 뒤 손님이 끔
  away(true);
  away(false);
  assert.equal(audio.paused, true);
});
