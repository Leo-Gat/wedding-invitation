import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';

const L = loadGs('apps-script/Logic.gs');
// vm 컨텍스트에서 만든 객체는 프로토타입이 달라 deepEqual 전에 평범한 객체로 바꾼다.
const plain = (x) => JSON.parse(JSON.stringify(x));


let seq = 0;
function row(id, attend, count = 1, extra = {}) {
  seq += 1;
  return {
    time: Date.parse('2027-01-01T00:00:00+09:00') + seq * 1000,
    respondentId: id,
    wave: 1,
    side: 'groom',
    name: '하객' + id,
    phone: '',
    attend,
    count: attend === 'absent' ? 0 : count,
    entryTime: attend === 'exhibition' ? '16:00' : '',
    meal: attend !== 'absent',
    mealCount: attend === 'absent' ? 0 : count,
    ...extra,
  };
}
function req(attend, extra = {}) {
  const base = {
    respondentId: 'resp-new-0001',
    wave: 1,
    side: 'bride',
    name: '이하객',
    phone: '',
    attend,
  };
  if (attend === 'absent') return { ...base, ...extra };
  return {
    ...base,
    count: 2,
    meal: true,
    mealCount: 2,
    entryTime: attend === 'exhibition' ? '16:20' : '',
    ...extra,
  };
}
// n명이 공연을 신청한 상태(한 줄에 1명씩)
function filled(n) {
  return Array.from({ length: n }, (_, i) => row('seat-' + String(i).padStart(4, '0'), 'performance', 1));
}

test('상수: 정원 120, 입장 시각 세 가지', () => {
  assert.equal(L.CAP, 120);
  assert.equal(L.TIME_CAP, 40);
  assert.deepEqual(plain(L.ENTRY_TIMES), ['16:00', '16:20', '16:40', '17:00']);
});

test('validateRsvp: 인원이 정수 1~10이 아니면 거절', () => {
  for (const count of [0, -1, 1.5, '3', 11, undefined]) {
    assert.deepEqual(plain(L.validateRsvp(req('performance', { count }))), { ok: false, reason: 'invalid', field: 'count' }, String(count));
  }
  assert.equal(L.validateRsvp(req('performance', { count: 10, mealCount: 10 })).ok, true);
});

test('validateRsvp: 식사 인원이 인원보다 많으면 거절', () => {
  assert.deepEqual(plain(L.validateRsvp(req('performance', { count: 2, meal: true, mealCount: 3 }))), { ok: false, reason: 'invalid', field: 'mealCount' });
  assert.deepEqual(plain(L.validateRsvp(req('performance', { meal: true, mealCount: 0 }))), { ok: false, reason: 'invalid', field: 'mealCount' });
  assert.equal(L.validateRsvp(req('performance', { meal: false, mealCount: undefined })).ok, true);
  assert.deepEqual(plain(L.validateRsvp(req('performance', { meal: 'yes' }))), { ok: false, reason: 'invalid', field: 'meal' });
});

test('validateRsvp: 전시 입장 시각은 세 값만', () => {
  assert.deepEqual(plain(L.validateRsvp(req('exhibition', { entryTime: '17:30' }))), { ok: false, reason: 'invalid', field: 'entryTime' });
  assert.equal(L.validateRsvp(req('exhibition', { entryTime: '17:00' })).ok, true);
});

test('validateRsvp: 이름·측·참석·회신ID·전화 형식', () => {
  assert.equal(L.validateRsvp(req('absent', { name: '   ' })).field, 'name');
  assert.equal(L.validateRsvp(req('absent', { name: 'ㄱ'.repeat(31) })).field, 'name');
  assert.equal(L.validateRsvp(req('absent', { side: 'both' })).field, 'side');
  assert.equal(L.validateRsvp(req('absent', { attend: 'maybe' })).field, 'attend');
  assert.equal(L.validateRsvp(req('absent', { respondentId: 'short' })).field, 'respondentId');
  assert.equal(L.validateRsvp(req('absent', { phone: '010-1234-5678' })).ok, true);
  assert.equal(L.validateRsvp(req('absent', { phone: '전화' })).field, 'phone');
});

test('validateRsvp: 불참은 측과 이름만 있으면 됨', () => {
  assert.equal(L.validateRsvp({ respondentId: 'resp-new-0001', wave: 2, side: 'groom', name: '김하객', attend: 'absent' }).ok, true);
});

test('normalizeRsvp: 보이지 않는 칸은 비운다', () => {
  const a = plain(L.normalizeRsvp(req('absent', { count: 3, meal: true, mealCount: 3, entryTime: '16:00' })));
  assert.equal(a.count, 0);
  assert.equal(a.meal, false);
  assert.equal(a.mealCount, 0);
  assert.equal(a.entryTime, '');
  const p = plain(L.normalizeRsvp(req('performance', { entryTime: '16:00', meal: false, mealCount: 2 })));
  assert.equal(p.entryTime, '');
  assert.equal(p.mealCount, 0);
  assert.equal(plain(L.normalizeRsvp(req('absent', { name: '  김하객 ' }))).name, '김하객');
});

test('latestByRespondent: 같은 사람은 마지막 회신만', () => {
  const rows = [row('AAAAAAAA', 'performance', 4), row('AAAAAAAA', 'performance', 2), row('BBBBBBBB', 'exhibition', 3)];
  const latest = plain(L.latestByRespondent(rows));
  assert.equal(latest.length, 2);
  assert.equal(latest.find((r) => r.respondentId === 'AAAAAAAA').count, 2);
});

test('seatsTaken: 마지막 회신의 공연 인원 합, 한 사람 빼기', () => {
  const rows = [row('AAAAAAAA', 'performance', 4), row('AAAAAAAA', 'performance', 2), row('BBBBBBBB', 'exhibition', 3)];
  assert.equal(L.seatsTaken(rows), 2);
  assert.equal(L.seatsTaken(rows, 'AAAAAAAA'), 0);
  assert.equal(L.seatsTaken([row('AAAAAAAA', 'performance', 4), row('AAAAAAAA', 'absent')]), 0);
});

test('decideRsvp: 118명 차 있으면 2명은 되고 3명은 full', () => {
  assert.deepEqual(plain(L.decideRsvp(filled(118), req('performance', { count: 2, mealCount: 2 }))), { ok: true });
  assert.deepEqual(plain(L.decideRsvp(filled(118), req('performance', { count: 3, mealCount: 3 }))), { ok: false, reason: 'full', left: 2 });
});

test('decideRsvp: 공연 인원을 바꾸면 자기 자리를 빼고 계산', () => {
  const rows = [...filled(115), row('resp-new-0001', 'performance', 4)]; // 119명
  assert.equal(L.decideRsvp(rows, req('performance', { count: 5, mealCount: 5 })).ok, true);
  assert.equal(L.decideRsvp(rows, req('performance', { count: 6, mealCount: 6 })).reason, 'full');
});

test('decideRsvp: 2차는 공연을 고를 수 없음', () => {
  assert.deepEqual(plain(L.decideRsvp([], req('performance', { wave: 2 }))), { ok: false, reason: 'invalid', field: 'attend' });
  assert.equal(L.decideRsvp([], req('exhibition', { wave: 2 })).ok, true);
});

test('decideRsvp: 형식이 틀리면 invalid가 먼저', () => {
  assert.deepEqual(plain(L.decideRsvp(filled(120), req('performance', { count: 0 }))), { ok: false, reason: 'invalid', field: 'count' });
});

test('summarize: 공연·전시 시간대·불참과 남은 자리', () => {
  const rows = [
    row('AAAAAAAA', 'performance', 2),
    row('BBBBBBBB', 'exhibition', 3, { entryTime: '16:20', mealCount: 1 }),
    row('CCCCCCCC', 'absent'),
    row('DDDDDDDD', 'exhibition', 2, { entryTime: '17:00', meal: false, mealCount: 0 }),
  ];
  assert.deepEqual(plain(L.summarize(rows)), {
    performance: { people: 2, meals: 2 },
    exhibition: {
      '16:00': { people: 0, meals: 0 },
      '16:20': { people: 1, meals: 1 },
      '16:40': { people: 0, meals: 0 },
      '17:00': { people: 1, meals: 0 },
    },
    meals: 3,
    absent: 1,
    seatsLeft: 118,
  });
});

test('validateGuestbook: 이름 1~20자, 내용 1~300자', () => {
  assert.equal(L.validateGuestbook({ name: '김', message: '축하해요' }).ok, true);
  assert.equal(L.validateGuestbook({ name: ' ', message: '축하해요' }).field, 'name');
  assert.equal(L.validateGuestbook({ name: 'ㄱ'.repeat(21), message: '축하해요' }).field, 'name');
  assert.equal(L.validateGuestbook({ name: '김', message: '   ' }).field, 'message');
  assert.equal(L.validateGuestbook({ name: '김', message: 'ㄱ'.repeat(301) }).field, 'message');
});

test('publicGuestbook: 숨김 빼고 최신순, 키는 name·message·date만', () => {
  const rows = [
    { time: Date.parse('2027-03-01T23:30:00+09:00'), name: '가', message: '첫째', hidden: false },
    { time: Date.parse('2027-03-02T10:00:00+09:00'), name: '나', message: '숨김', hidden: true },
    { time: Date.parse('2027-03-03T10:00:00+09:00'), name: '다', message: '셋째', hidden: false },
  ];
  assert.deepEqual(plain(L.publicGuestbook(rows)), [
    { name: '다', message: '셋째', date: '2027.03.03' },
    { name: '가', message: '첫째', date: '2027.03.01' },
  ]);
});

test('latestByRespondent: 시트를 정렬해도 시각이 가장 늦은 회신을 씀', () => {
  const late = { ...row('AAAAAAAA', 'absent'), time: Date.parse('2027-01-10T00:00:00+09:00') };
  const early = { ...row('AAAAAAAA', 'performance', 5), time: Date.parse('2027-01-05T00:00:00+09:00') };
  const latest = plain(L.latestByRespondent([late, early]));
  assert.equal(latest.length, 1);
  assert.equal(latest[0].attend, 'absent');
  assert.equal(L.seatsTaken([late, early]), 0);
});

test('publicStatus: 2차 공연은 늘 닫힘, 1차는 정원에 따라. 찬 전시 시각은 모두에게', () => {
  assert.deepEqual(plain(L.publicStatus([], 2)), { wave: 2, performanceOpen: false, fullTimes: [] });
  assert.deepEqual(plain(L.publicStatus([], 1)), { wave: 1, performanceOpen: true, fullTimes: [] });
  assert.equal(L.publicStatus(filled(119), 1).performanceOpen, true);
  assert.equal(L.publicStatus(filled(120), 1).performanceOpen, false);
  assert.deepEqual(plain(L.publicStatus(shows(39), 2).fullTimes), []);
  assert.deepEqual(plain(L.publicStatus(shows(40), 2).fullTimes), ['16:20']);
});

// n건이 그 전시 시각에 등록한 상태
function shows(n, entryTime = '16:20') {
  return Array.from({ length: n }, (_, i) => row('show-' + String(i).padStart(4, '0'), 'exhibition', 2, { entryTime }));
}

test('decideRsvp: 전시는 시각마다 등록 40건까지, 식사 인원은 상관없음', () => {
  assert.equal(L.decideRsvp(shows(39), req('exhibition', { mealCount: 10 })).ok, true);
  assert.deepEqual(plain(L.decideRsvp(shows(40), req('exhibition'))), { ok: false, reason: 'full', field: 'entryTime' });
  assert.equal(L.decideRsvp(shows(40), req('exhibition', { entryTime: '16:40' })).ok, true);
});

test('전시: 인원 없이도 받고 1명으로 저장, 식사 인원은 1~10명', () => {
  const r = req('exhibition', { count: undefined, mealCount: 4 });
  assert.equal(L.validateRsvp(r).ok, true);
  assert.equal(L.normalizeRsvp(r).count, 1);
  assert.equal(L.normalizeRsvp(r).mealCount, 4);
  assert.equal(L.validateRsvp(req('exhibition', { mealCount: 11 })).field, 'mealCount');
});

test('decideRsvp: 정원이 넘쳐 있어도 잡아 둔 자리를 그대로 두거나 줄이는 것은 받음', () => {
  const seats = [...filled(121), row('resp-new-0001', 'performance', 4)];
  assert.equal(L.decideRsvp(seats, req('performance', { count: 4, mealCount: 4 })).ok, true);
  assert.equal(L.decideRsvp(seats, req('performance', { count: 5, mealCount: 5 })).reason, 'full');
  const mine = [...shows(41), row('resp-new-0001', 'exhibition', 1, { entryTime: '16:20' })];
  assert.equal(L.decideRsvp(mine, req('exhibition')).ok, true);
  assert.equal(L.decideRsvp(mine, req('performance')).ok, true);
});
