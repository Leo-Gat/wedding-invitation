import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../site/js/music.js';

// 가짜 오디오: allowed가 false면 휴대폰처럼 소리 재생을 막는다.
function boot({ allowed = true } = {}) {
  const audio = {
    paused: true, muted: false, currentTime: 0, allowed,
    async play() { if (!this.allowed) throw new Error('NotAllowedError'); this.paused = false; },
    pause() { this.paused = true; },
  };
  let timer;
  const spins = [];
  const player = createPlayer(audio, { onChange: (on) => spins.push(on), later: (fn) => { timer = fn; } });
  const settle = () => new Promise((r) => setImmediate(r));
  return { audio, player, spins, settle, threeSeconds: async () => { timer(); await settle(); } };
}
const heard = (a) => !a.paused && !a.muted;

test('음악: 레코드는 처음부터 돌고, 노래는 3초 뒤에 나옴', async () => {
  const { audio, player, spins, threeSeconds } = boot();
  player.start();
  assert.deepEqual(spins, [true]);
  assert.equal(heard(audio), false);
  await threeSeconds();
  assert.equal(heard(audio), true);
});

test('음악: 소리가 막히면 계속 돌다가 첫 터치에 나옴', async () => {
  const { audio, player, spins, settle, threeSeconds } = boot({ allowed: false });
  player.start();
  await threeSeconds();
  assert.equal(heard(audio), false);
  assert.equal(spins.at(-1), true);
  audio.allowed = true;
  player.gesture();
  await settle();
  assert.equal(heard(audio), true);
});

test('음악: 3초 전에 터치하면 소리 없이 준비했다가 3초에 처음부터 나옴', async () => {
  const { audio, player, settle, threeSeconds } = boot();
  player.start();
  player.gesture();
  await settle();
  assert.equal(heard(audio), false);
  audio.currentTime = 2;
  await threeSeconds();
  assert.equal(heard(audio), true);
  assert.equal(audio.currentTime, 0);
});

test('음악: 3초 전에 끄면 나오지 않고, 다시 누르면 바로 나옴', async () => {
  const { audio, player, spins, settle, threeSeconds } = boot();
  player.start();
  player.toggle();
  await threeSeconds();
  player.gesture();
  await settle();
  assert.equal(heard(audio), false);
  assert.equal(spins.at(-1), false);
  player.toggle();
  await settle();
  assert.equal(heard(audio), true);
  assert.equal(spins.at(-1), true);
});

test('음악: 막혀서 조용히 도는 레코드를 누르면 꺼지지 않고 켜짐', async () => {
  const { audio, player, spins, settle, threeSeconds } = boot({ allowed: false });
  player.start();
  await threeSeconds();
  audio.allowed = true;
  player.toggle();
  await settle();
  assert.equal(heard(audio), true);
  assert.equal(spins.at(-1), true);
});

test('음악: 다른 앱으로 나가면 멈추고 돌아오면 이어지며, 꺼 둔 것은 그대로', async () => {
  const { audio, player, settle, threeSeconds } = boot();
  player.start();
  await threeSeconds();
  player.away(true);
  assert.equal(heard(audio), false);
  player.away(false);
  await settle();
  assert.equal(heard(audio), true);
  player.toggle();
  player.away(true);
  player.away(false);
  await settle();
  assert.equal(heard(audio), false);
});
