import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';
import { makeFakeGas } from './fake-gas.mjs';

const BEFORE = Date.parse('2027-02-01T12:00:00+09:00');

function boot() {
  const gas = makeFakeGas();
  const G = loadGs(['apps-script/Logic.gs', 'apps-script/Code.gs'], gas.globals);
  G.now_ = () => BEFORE;
  G.setup();
  const key = gas.props.get('WAVE1_KEY');
  const get = (params) => JSON.parse(G.doGet({ parameter: params }).getContent());
  const post = (body) => JSON.parse(G.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
  return { gas, G, key, get, post, sheet: (n) => gas.sheets.get(n) };
}

function rsvp(extra = {}) {
  return {
    action: 'rsvp',
    respondentId: 'resp-' + Math.random().toString(36).slice(2, 12),
    side: 'groom',
    name: '김하객',
    phone: '',
    attend: 'performance',
    count: 1,
    meal: true,
    mealCount: 1,
    entryTime: '',
    ...extra,
  };
}

test('setup: 세 시트와 머리글, 24자 1차 키', () => {
  const { sheet, key } = boot();
  assert.deepEqual(sheet('회신').rows[0], ['시각', '회신ID', '차수', '측', '성함', '전화', '참석', '인원', '입장시각', '식사', '식사인원']);
  assert.deepEqual(sheet('방명록').rows[0], ['시각', '이름', '내용', '숨김']);
  assert.ok(sheet('집계'));
  assert.equal(typeof key, 'string');
  assert.equal(key.length, 24);
});

test('setup을 두 번 돌려도 키와 회신이 그대로', () => {
  const { G, gas, key, post, sheet } = boot();
  post(rsvp({ key }));
  G.setup();
  assert.equal(gas.props.get('WAVE1_KEY'), key);
  assert.equal(sheet('회신').rows.length, 2);
});

test('맞는 키로 공연 회신 → 한글 값으로 한 줄, 집계 남은 자리 119', () => {
  const { key, post, sheet } = boot();
  const res = post(rsvp({ key, side: 'bride', name: ' 이하객 ', phone: '010-1234-5678' }));
  assert.deepEqual(res, { ok: true });
  const r = sheet('회신').rows[1];
  assert.equal(r[2], 1);
  assert.equal(r[3], '신부측');
  assert.equal(r[4], '이하객');
  assert.equal(r[5], '010-1234-5678');
  assert.equal(r[6], '공연');
  assert.equal(r[7], 1);
  assert.equal(r[9], '예');
  assert.equal(r[10], 1);
  const rows = sheet('집계').rows;
  assert.deepEqual(rows[0], ['항목', '인원', '식사']);
  assert.deepEqual(rows.find((x) => x[0] === '공연'), ['공연', 1, 1]);
  assert.equal(rows.find((x) => x[0] === '남은 공연 자리')[1], 119);
  assert.ok(rows.find((x) => x[0] === '마지막 갱신'));
});

test('전시 회신은 입장 시각과 식사 아니오가 그대로', () => {
  const { post, sheet } = boot();
  post(rsvp({ attend: 'exhibition', entryTime: '17:00', count: 2, meal: false, mealCount: 0 }));
  const r = sheet('회신').rows[1];
  assert.equal(r[2], 2);
  assert.equal(r[6], '전시');
  assert.equal(r[8], '17:00');
  assert.equal(r[9], '아니오');
  assert.equal(r[10], 0);
});

test('키가 틀리거나 없으면 공연은 invalid, 줄이 생기지 않음', () => {
  const { post, sheet } = boot();
  assert.deepEqual(post(rsvp({ key: 'wrong' })), { ok: false, reason: 'invalid', field: 'attend' });
  assert.deepEqual(post(rsvp({})), { ok: false, reason: 'invalid', field: 'attend' });
  assert.equal(sheet('회신').rows.length, 1);
});

test('119명 차 있을 때 공연 2명은 full, 줄이 생기지 않음', () => {
  const { key, post, sheet } = boot();
  for (let i = 0; i < 119; i++) assert.equal(post(rsvp({ key })).ok, true);
  assert.deepEqual(post(rsvp({ key, count: 2, mealCount: 2 })), { ok: false, reason: 'full', left: 1 });
  assert.equal(sheet('회신').rows.length, 120);
});

test('잠금: 읽기·판단·쓰기가 잠금 안에서, 거절돼도 풀림', () => {
  const { key, post, gas } = boot();
  gas.lockLog.length = 0;
  post(rsvp({ key }));
  // 실제 Apps Script는 쓰기를 모아 두므로 잠금을 풀기 전에 flush해야 다음 사람이 읽는다.
  assert.deepEqual(gas.lockLog, ['lock', 'read', 'append', 'flush', 'unlock']);
  gas.lockLog.length = 0;
  post(rsvp({ key: 'wrong' }));
  assert.deepEqual(gas.lockLog, ['lock', 'read', 'flush', 'unlock']);
});

test('시트에 손으로 넣은 회신ID 빈 줄도 각각 한 사람으로 센다', () => {
  const { key, get, sheet } = boot();
  const t = new Date(BEFORE);
  sheet('회신').appendRow([t, '', 1, '신랑측', '오프라인1', '', '공연', 60, '', '예', 60]);
  sheet('회신').appendRow([t, '', 1, '신부측', '오프라인2', '', '공연', 60, '', '예', 60]);
  assert.deepEqual(get({ action: 'status', k: key }), { ok: true, wave: 1, performanceOpen: false, fullTimes: [] });
});

test('status: 1차 키면 wave 1, 아니면 2. 회신 내용은 응답에 없음', () => {
  const { key, get, post } = boot();
  post(rsvp({ key, name: '비밀이름', phone: '010-9999-8888' }));
  const s1 = get({ action: 'status', k: key });
  assert.deepEqual(s1, { ok: true, wave: 1, performanceOpen: true, fullTimes: [] });
  assert.deepEqual(get({ action: 'status' }), { ok: true, wave: 2, performanceOpen: false, fullTimes: [] });
  const raw = JSON.stringify(s1) + JSON.stringify(get({ action: 'guestbook' }));
  assert.ok(!raw.includes('비밀이름'));
  assert.ok(!raw.includes('9999'));
});

test('방명록: 글자 그대로 저장되고 숨김 줄은 빠짐', () => {
  const { get, post, sheet } = boot();
  assert.deepEqual(post({ action: 'guestbook', name: '친구', message: '<script>alert(1)</script>' }), { ok: true });
  post({ action: 'guestbook', name: '숨길사람', message: '숨겨질 글' });
  sheet('방명록').rows[2][3] = true; // 두 사람이 숨김 체크
  const res = get({ action: 'guestbook' });
  assert.equal(res.ok, true);
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].message, '<script>alert(1)</script>');
});

test('방명록: 빈 내용은 invalid', () => {
  const { post, sheet } = boot();
  assert.deepEqual(post({ action: 'guestbook', name: '친구', message: '  ' }), { ok: false, reason: 'invalid', field: 'message' });
  assert.equal(sheet('방명록').rows.length, 1);
});

test('알 수 없는 요청과 깨진 본문은 invalid', () => {
  const { G, get } = boot();
  assert.equal(get({ action: 'nope' }).ok, false);
  const res = JSON.parse(G.doPost({ postData: { contents: '{깨짐' } }).getContent());
  assert.deepEqual(res, { ok: false, reason: 'invalid', field: 'body' });
});

test('시트 자동 변환: 입장 시각이 시간 값으로 바뀌지 않고 집계에 잡힘', () => {
  const { post, sheet } = boot();
  post(rsvp({ attend: 'exhibition', entryTime: '16:20', count: 2, meal: true, mealCount: 2 }));
  post(rsvp({ attend: 'exhibition', entryTime: '16:20', count: 1, meal: false, mealCount: 0 }));
  assert.equal(sheet('회신').rows[1][8], '16:20');
  assert.deepEqual(sheet('집계').rows.find((x) => x[0] === '전시 16:20'), ['전시 16:20', 2, 2]);
});

test('시트 자동 변환: 손으로 넣은 시간 값(Date) 입장 시각도 센다', () => {
  const { post, sheet } = boot();
  sheet('회신').rows.push([new Date(BEFORE), '', 2, '신부측', '손님', '', '전시', 2, new Date(1899, 11, 30, 17, 0), '예', 2]);
  post(rsvp({ attend: 'exhibition', entryTime: '17:00', count: 1, meal: false, mealCount: 0 }));
  assert.deepEqual(sheet('집계').rows.find((x) => x[0] === '전시 17:00'), ['전시 17:00', 2, 2]);
});

test('시트 자동 변환: 하이픈 없는 전화번호의 앞 0이 남음', () => {
  const { post, sheet } = boot();
  post(rsvp({ attend: 'exhibition', entryTime: '16:00', phone: '01012345678' }));
  assert.equal(sheet('회신').rows[1][5], '01012345678');
});

test('시트 자동 변환: =로 시작하는 이름·글이 수식이 되지 않음', () => {
  const { get, post, sheet } = boot();
  post(rsvp({ attend: 'absent', name: '=IMAGE(1)' }));
  assert.equal(String(sheet('회신').rows[1][4]).replace(/^'/, ''), '=IMAGE(1)');
  post({ action: 'guestbook', name: '+친구', message: '=)' });
  const e = get({ action: 'guestbook' }).entries[0];
  assert.equal(e.name, '+친구');
  assert.equal(e.message, '=)');
});

test('전시는 등록 1건을 1명으로 세고, 한 시각에 40건이면 status에 실리고 더는 받지 않음', () => {
  const { key, get, post, sheet } = boot();
  const show = (extra = {}) => rsvp({ attend: 'exhibition', entryTime: '16:20', count: 3, mealCount: 3, ...extra });
  for (let i = 0; i < 39; i++) assert.equal(post(show()).ok, true);
  assert.deepEqual(get({ action: 'status' }).fullTimes, []);
  assert.equal(post(show()).ok, true);
  assert.deepEqual(get({ action: 'status' }).fullTimes, ['16:20']);
  assert.deepEqual(get({ action: 'status', k: key }).fullTimes, ['16:20']);
  assert.deepEqual(post(show()), { ok: false, reason: 'full', field: 'entryTime' });
  assert.equal(sheet('회신').rows.length, 41);
  assert.equal(sheet('회신').rows[1][7], 1);
  assert.deepEqual(sheet('집계').rows.find((x) => x[0] === '전시 16:20'), ['전시 16:20', 40, 120]);
  assert.equal(post(show({ entryTime: '16:40' })).ok, true);
});

test('집계: 공연 참석 인원과 식사 인원이 따로, 식사 합계는 공연·전시를 더한 수', () => {
  const { key, post, sheet } = boot();
  post(rsvp({ key, count: 4, mealCount: 3 }));
  post(rsvp({ key, count: 2, meal: false, mealCount: undefined }));
  post(rsvp({ attend: 'exhibition', entryTime: '17:00', count: 1, mealCount: 5 }));
  const rows = sheet('집계').rows;
  assert.deepEqual(rows.find((x) => x[0] === '공연'), ['공연', 6, 3]);
  assert.deepEqual(rows.find((x) => x[0] === '전시 17:00'), ['전시 17:00', 1, 5]);
  assert.deepEqual(rows.find((x) => x[0] === '식사 합계'), ['식사 합계', '', 8]);
});

test('2월 24일이 지나도 정원이 남아 있으면 공연을 받음', () => {
  const { G, key, get, post } = boot();
  G.now_ = () => Date.parse('2027-03-01T12:00:00+09:00');
  assert.equal(get({ action: 'status', k: key }).performanceOpen, true);
  assert.deepEqual(post(rsvp({ key })), { ok: true });
});
