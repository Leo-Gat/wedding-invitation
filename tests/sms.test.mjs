import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { loadGs } from './load-gs.mjs';
import { makeFakeGas } from './fake-gas.mjs';

const T0 = Date.parse('2027-02-01T12:00:00+09:00');
const MIN = 60000;
const ID = 'guest-0001';

function boot({ start = true } = {}) {
  const gas = makeFakeGas();
  const sent = [];
  const triggers = [];
  let reply = () => ({ code: 200, body: { failedMessageList: [] } });
  const g = gas.globals;
  g.LockService.getDocumentLock = () => ({ tryLock: () => true, releaseLock: () => {} });
  g.Utilities.computeHmacSha256Signature = (v, k) => [...new Int8Array(createHmac('sha256', k).update(v).digest())];
  g.UrlFetchApp = {
    fetch: (url, opt) => {
      sent.push({ url, headers: opt.headers, ...JSON.parse(opt.payload).messages[0] });
      const r = reply();
      return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) };
    },
  };
  g.ScriptApp = {
    getProjectTriggers: () => triggers.slice(),
    deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
    newTrigger: (fn) => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => triggers.push({ getHandlerFunction: () => fn }) }) }) }),
  };
  const G = loadGs(['apps-script/Logic.gs', 'apps-script/Code.gs', 'apps-script/Sms.gs'], g);
  let now = T0;
  G.now_ = () => now;
  G.setup();
  for (const [k, v] of Object.entries({ SOLAPI_KEY: 'K', SOLAPI_SECRET: 'S', SMS_FROM: '010-9999-0000', SMS_RELAY_URL: 'https://relay.test/', SMS_RELAY_TOKEN: 'T' })) gas.props.set(k, v);
  if (start) G.smsStart();
  const post = (extra = {}) => {
    now += MIN;
    const res = JSON.parse(G.doPost({ postData: { contents: JSON.stringify({
      action: 'rsvp', key: gas.props.get('WAVE1_KEY'), respondentId: ID, side: 'groom', name: '김하객', phone: '010-1234-5678',
      attend: 'performance', count: 2, meal: true, mealCount: 1, ...extra }) } }).getContent());
    assert.equal(res.ok, true);
  };
  const tick = () => { now += MIN; G.smsTick(); return sent.splice(0); };
  return { G, gas, post, tick, triggers, setReply: (f) => { reply = f; }, skip: (ms) => { now += ms; }, log: () => gas.sheets.get('문자').rows.slice(1) };
}

const show = { attend: 'exhibition', entryTime: '16:20', count: 1, meal: false };

test('처음 등록하면 확정 문자 한 통, 다음 차례에는 다시 보내지 않는다', () => {
  const b = boot();
  b.post();
  const [m, ...rest] = b.tick();
  assert.equal(rest.length, 0);
  assert.equal(m.url, 'https://relay.test/messages/v4/send-many/detail');
  assert.equal(m.to, '01012345678');
  assert.equal(m.from, '01099990000');
  assert.match(m.text, /김하객님, 참석이 확정되었습니다/);
  assert.match(m.text, /오후 2시/);
  assert.match(m.text, /인원: 2명\n- 식사: 1명/);
  const [, date, salt, sig] = /date=(\S+), salt=(\S+), signature=(\S+)$/.exec(m.headers.Authorization);
  assert.equal(sig, createHmac('sha256', 'S').update(date + salt).digest('hex'));
  assert.equal(b.log()[0][6], '접수');
  assert.equal(b.tick().length, 0);
});

test('내용을 바꾸면 변경 문자, 같은 내용으로 다시 보내면 문자 없음', () => {
  const b = boot();
  b.post(); b.tick();
  b.post();
  assert.equal(b.tick().length, 0);
  b.post(show);
  const [m] = b.tick();
  assert.match(m.text, /참석 내용이 변경되었습니다/);
  assert.match(m.text, /결혼전시[\s\S]*오후 4시 20분 입장[\s\S]*식사: 안 함/);
  assert.doesNotMatch(m.text, /인원:/);
});

test('5분 안에 여러 번 고치면 마지막 내용으로 확정 문자 한 통', () => {
  const b = boot();
  b.post(); b.post(show);
  const out = b.tick();
  assert.equal(out.length, 1);
  assert.match(out[0].text, /확정[\s\S]*결혼전시/);
});

test('처음부터 불참석은 문자 없음, 참석했다가 불참석이면 변경, 다시 참석이면 확정', () => {
  const b = boot();
  b.post({ attend: 'absent' });
  assert.equal(b.tick().length, 0);
  b.post(); assert.match(b.tick()[0].text, /확정되었습니다/);
  b.post({ attend: 'absent' }); assert.match(b.tick()[0].text, /불참석으로 변경/);
  b.post(); assert.match(b.tick()[0].text, /확정되었습니다/);
});

test('번호가 없거나 국내 휴대폰이 아니면 보내지 않는다', () => {
  const b = boot();
  b.post({ phone: '' });
  b.post({ respondentId: 'guest-0002', phone: '02-123-4567' });
  b.post({ respondentId: 'guest-0003', phone: '0014155551234' });
  assert.equal(b.tick().length, 0);
  assert.equal(b.G.smsPhone('00821012345678'), '01012345678');
});

test('켜기 전 회신에는 보내지 않고, 켠 뒤에 고치면 변경 문자', () => {
  const b = boot({ start: false });
  b.post();
  assert.equal(b.tick().length, 0);
  b.G.smsStart();
  assert.equal(b.tick().length, 0);
  b.post({ count: 3 });
  assert.match(b.tick()[0].text, /변경[\s\S]*인원: 3명/);
});

test('실패하면 세 번까지만 다시 보내고, 회신은 그대로 남는다', () => {
  const b = boot();
  b.setReply(() => ({ code: 200, body: { failedMessageList: [{ statusCode: '3040', statusMessage: '등록되지 않은 발신번호입니다.' }] } }));
  b.post();
  assert.equal(b.tick().length + b.tick().length + b.tick().length, 3);
  assert.equal(b.tick().length, 0);
  assert.equal(b.log()[0][6], '실패');
  assert.match(b.log()[0][8], /3040/);
  assert.equal(b.gas.sheets.get('회신').rows.length, 2);
});

test('한 번호로 5통, 하루 50통까지만. 넘친 분은 다음 날 받는다', () => {
  const b = boot();
  for (let i = 0; i < 7; i++) b.post({ respondentId: `prank-000${i}`, count: 1, mealCount: 1 });
  assert.equal(b.tick().length, 5);
  for (let i = 0; i < 50; i++) b.post({ respondentId: `guest-1${String(i).padStart(3, '0')}`, phone: `0102222${String(i).padStart(4, '0')}`, count: 1 });
  assert.equal(b.tick().length, 45);
  assert.equal(b.tick().length, 0);
  b.skip(86400000);
  assert.equal(b.tick().length, 5);
});

test('이름 칸의 링크는 문자에 실리지 않는다', () => {
  const b = boot();
  b.post({ name: '김 http://bad.kr/1' });
  assert.doesNotMatch(b.tick()[0].text, /:\/\/|bad\.kr/);
});

test('켜기를 두 번 눌러도 예약은 하나, 끄면 없어진다', () => {
  const b = boot();
  b.G.smsStart();
  assert.equal(b.triggers.length, 1);
  b.G.smsStop();
  assert.equal(b.triggers.length, 0);
});
