import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeApi, fakeOptionsFromSearch } from '../site/js/fake-api.js';
import { createApi } from '../site/js/api.js';

const perf = (extra = {}) => ({ action: 'rsvp', key: 'test', respondentId: 'resp-aaaaaaaa', attend: 'performance', side: 'groom', name: '김', count: 2, meal: true, mealCount: 2, phone: '', ...extra });

test('가짜 서버: test 키는 1차, 공연 신청하면 자리가 줄고 차면 닫힘', async () => {
  const api = createFakeApi({ cap: 3 });
  assert.deepEqual(await api.status('test'), { ok: true, wave: 1, performanceOpen: true, fullTimes: [] });
  assert.deepEqual(await api.status(''), { ok: true, wave: 2, performanceOpen: false, fullTimes: [] });
  assert.deepEqual(await api.submitRsvp(perf()), { ok: true });
  assert.deepEqual(await api.submitRsvp(perf({ respondentId: 'resp-bbbbbbbb', count: 2 })), { ok: false, reason: 'full', left: 1 });
  assert.deepEqual(await api.submitRsvp(perf({ respondentId: 'resp-bbbbbbbb', count: 1, mealCount: 1 })), { ok: true });
  assert.equal((await api.status('test')).performanceOpen, false);
  // 같은 사람이 줄이면 자리가 돌아옴
  assert.deepEqual(await api.submitRsvp(perf({ count: 1, mealCount: 1 })), { ok: true });
  assert.equal((await api.status('test')).performanceOpen, true);
});

test('가짜 서버: 2차 키로 공연은 invalid', async () => {
  const api = createFakeApi();
  assert.deepEqual(await api.submitRsvp(perf({ key: '' })), { ok: false, reason: 'invalid', field: 'attend' });
});

test('가짜 서버: failNext면 첫 제출만 network 실패', async () => {
  const api = createFakeApi({ failNext: true });
  assert.deepEqual(await api.submitRsvp(perf()), { ok: false, reason: 'network' });
  assert.deepEqual(await api.submitRsvp(perf()), { ok: true });
});

test('가짜 서버: 방명록 쓰고 최신순으로 읽기', async () => {
  const api = createFakeApi();
  assert.deepEqual(await api.postGuestbook({ name: '가', message: '하나' }), { ok: true });
  assert.deepEqual(await api.postGuestbook({ name: '나', message: '둘' }), { ok: true });
  assert.equal((await api.postGuestbook({ name: '다', message: '  ' })).ok, false);
  const res = await api.guestbook();
  assert.deepEqual(res.entries.map((e) => e.message), ['둘', '하나']);
});

test('fakeOptionsFromSearch: fake=full, fake=fail', () => {
  assert.equal(fakeOptionsFromSearch('?k=test&fake=full').seatsTaken, 120);
  assert.equal(fakeOptionsFromSearch('?k=test&fake=fail').failNext, true);
  assert.deepEqual(fakeOptionsFromSearch(''), { seatsTaken: 0, timesTaken: {}, failNext: false });
});

test('createApi: apiUrl이 비면 가짜 서버', async () => {
  const api = createApi({ apiUrl: '' });
  assert.deepEqual(await api.status('test'), { ok: true, wave: 1, performanceOpen: true, fullTimes: [] });
});

test('createApi: POST는 text/plain JSON 본문', async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ ok: true }) }; };
  const api = createApi({ apiUrl: 'https://script.example/exec', fetchImpl });
  assert.deepEqual(await api.submitRsvp(perf()), { ok: true });
  assert.equal(seen.url, 'https://script.example/exec');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.headers['Content-Type'], 'text/plain;charset=utf-8');
  assert.deepEqual(JSON.parse(seen.init.body), perf());
});

test('createApi: status 주소에 키가 인코딩되어 들어감', async () => {
  let url;
  const api = createApi({ apiUrl: 'https://script.example/exec', fetchImpl: async (u) => { url = u; return { ok: true, json: async () => ({ ok: true, wave: 1, performanceOpen: true }) }; } });
  await api.status('a b&c');
  assert.equal(url, 'https://script.example/exec?action=status&k=a%20b%26c');
});

test('createApi: 네트워크 오류·제한 시간 초과는 network', async () => {
  const broken = createApi({ apiUrl: 'https://x/exec', fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  assert.deepEqual(await broken.status('k'), { ok: false, reason: 'network' });
  const slow = createApi({ apiUrl: 'https://x/exec', timeoutMs: 20, fetchImpl: (u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted')))) });
  assert.deepEqual(await slow.guestbook(), { ok: false, reason: 'network' });
  const bad = createApi({ apiUrl: 'https://x/exec', fetchImpl: async () => ({ ok: false, json: async () => ({}) }) });
  assert.deepEqual(await bad.guestbook(), { ok: false, reason: 'network' });
});

test('createApi: apiUrl이 비어도 localhost가 아니면 가짜 서버를 쓰지 않음', async () => {
  const live = createApi({ apiUrl: '', hostname: 'someone.github.io' });
  assert.deepEqual(await live.status('test'), { ok: false, reason: 'network' });
  assert.deepEqual(await live.submitRsvp(perf()), { ok: false, reason: 'network' });
  const local = createApi({ apiUrl: '', hostname: '127.0.0.1' });
  assert.equal((await local.status('test')).ok, true);
});

test('가짜 서버: 전시 시각이 40명이 되면 그 시각만 닫힘', async () => {
  const api = createFakeApi({ timesTaken: { '16:20': 39 } });
  const show = (count) => perf({ attend: 'exhibition', entryTime: '16:20', count, mealCount: count });
  assert.deepEqual(await api.submitRsvp(show(4)), { ok: true }); // 식사가 4명이어도 1명으로 센다
  assert.deepEqual(await api.submitRsvp({ ...show(1), respondentId: 'resp-bbbbbbbb' }), { ok: false, reason: 'full', field: 'entryTime' });
  assert.deepEqual((await api.status('')).fullTimes, ['16:20']);
});
