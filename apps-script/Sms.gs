// 참석 확정·변경 문자. 회신 저장(Code.gs)과 따로 돈다: 5분마다 '회신' 탭을 보고, 아직 알리지 않은 내용이 있는 하객에게만 보낸다.
// 문자가 실패해도 참석 등록은 그대로 저장된다. smsStart()를 실행하기 전에는 아무것도 보내지 않는다.
//
// 스크립트 속성에 넣는 값(저장소에 적지 않는다):
//   SOLAPI_KEY, SOLAPI_SECRET  솔라피 API 키
//   SMS_FROM                   솔라피에 등록한 발신번호(숫자만)
//   SMS_RELAY_URL              고정 IP 중계 서버 주소(https://…). 솔라피는 등록한 IP에서 온 요청만 받는데 Apps Script는 IP가 바뀐다
//   SMS_RELAY_TOKEN            중계 서버 암호

var SMS_SHEET = '문자';
var SMS_HEADER = ['시각', '회신ID', '성함', '전화', '종류', '내용', '상태', '알린 내용', '결과'];
var SMS_DAY_CAP = 50; // 하루에 보내는 최대 건수(개인 계정의 하루 한도가 50건부터다). 넘으면 다음 날 이어서 보낸다
var SMS_PHONE_CAP = 5; // 한 번호로 보내는 최대 건수. 남의 번호로 장난치는 것을 막는다
var SMS_TRIES = 3;

// 국내 휴대폰만. 하이픈·국가번호를 떼고, 아니면 빈 글자.
function smsPhone(phone) {
  var d = String(phone || '').replace(/\D/g, '').replace(/^(00)?82(?=1)/, '0');
  return /^01[016789]\d{7,8}$/.test(d) ? d : '';
}

// 이름 칸에 적힌 링크 따위가 문자에 실리지 않게 글자와 빈칸만 남긴다.
function smsName(name) {
  return String(name || '').replace(/[^가-힣A-Za-z ]/g, '').trim().slice(0, 20);
}

function smsFacts(r) {
  if (r.attend === 'absent') return 'absent|' + smsPhone(r.phone);
  return [r.attend, r.attend === 'performance' ? r.count : '', r.entryTime, r.meal ? r.mealCount : 0, smsPhone(r.phone)].join('|');
}

function smsText(kind, r) {
  var name = smsName(r.name);
  var hello = name ? name + '님, ' : '';
  var head = '[김의신·이현민 결혼식]\n';
  if (r.attend === 'absent') {
    return head + hello + '불참석으로 변경되었습니다.\n마음 전해 주셔서 감사합니다.\n\n다시 바꾸시려면 받으신 청첩장에서 [참석 여부 등록]을 눌러 주세요.';
  }
  var performance = r.attend === 'performance';
  var hm = String(r.entryTime).split(':');
  var lines = [
    head + hello + (kind === '변경' ? '참석 내용이 변경되었습니다.' : '참석이 확정되었습니다.'),
    '',
    '- 일정: ' + (performance ? '1부 결혼공연' : '결혼전시'),
    '- 일시: 2027년 4월 24일(토) ' + (performance ? '오후 2시' : '오후 ' + (Number(hm[0]) - 12) + '시' + (hm[1] === '00' ? '' : ' ' + hm[1] + '분') + ' 입장'),
    '- 장소: 서울시 어울림플라자 B동 (1층 로비 입장)',
  ];
  if (performance) lines.push('- 인원: ' + r.count + '명');
  lines.push('- 식사: ' + (r.meal ? r.mealCount + '명' : '안 함'));
  lines.push('', '내용을 바꾸시려면 받으신 청첩장에서 [참석 여부 등록]을 눌러 주세요.');
  return lines.join('\n');
}

// 지금 보내야 할 문자 목록. rows: 회신, logs: 문자 탭({ time, respondentId, phone, status, facts }), startMs: 문자를 켠 시각.
function planSms(rows, logs, startMs, nowMs) {
  var today = kstDate_(nowMs);
  var room = SMS_DAY_CAP - logs.filter(function (l) { return kstDate_(l.time) === today; }).length;
  var out = [];
  latestByRespondent(rows).forEach(function (r) {
    if (out.length >= room) return;
    if (r.time < startMs || r.respondentId.indexOf('sheet-row-') === 0) return;
    var phone = smsPhone(r.phone);
    if (!phone) return;

    var facts = smsFacts(r);
    var mine = logs.filter(function (l) { return l.respondentId === r.respondentId; });
    var told = mine.filter(function (l) { return l.status !== '실패'; }).pop();
    if (told && told.facts === facts) return;
    // 문자를 켜기 전에 이미 참석으로 등록해 둔 분이 고친 것도 '변경'이다.
    var before = previousOf_(rows.filter(function (x) { return x.time < startMs; }), r.respondentId);
    if (!told && before && smsFacts(before) === facts) return;
    var wasGoing = told ? told.facts.indexOf('absent|') !== 0 : !!before && before.attend !== 'absent';
    if (r.attend === 'absent' && !wasGoing) return; // 처음부터 불참석이면 보내지 않는다

    var fails = 0;
    for (var i = mine.length - 1; i >= 0 && mine[i].status === '실패' && mine[i].facts === facts; i--) fails++;
    if (fails >= SMS_TRIES) return;
    var sentToPhone = function (list) { return list.filter(function (x) { return x.phone === phone; }).length; };
    if (sentToPhone(logs) + sentToPhone(out) >= SMS_PHONE_CAP) return;

    var kind = wasGoing ? '변경' : '확정';
    out.push({ respondentId: r.respondentId, name: smsName(r.name), phone: phone, kind: kind, text: smsText(kind, r), facts: facts });
  });
  return out;
}

function smsProps_() {
  var p = PropertiesService.getScriptProperties();
  var out = {};
  ['SOLAPI_KEY', 'SOLAPI_SECRET', 'SMS_FROM', 'SMS_RELAY_URL', 'SMS_RELAY_TOKEN'].forEach(function (k) {
    out[k] = String(p.getProperty(k) || '').trim();
    if (!out[k]) throw new Error('스크립트 속성이 비어 있어요: ' + k);
  });
  return out;
}

function smsSheet_() {
  var isNew = !ss_().getSheetByName(SMS_SHEET);
  var sheet = ensureSheet_(SMS_SHEET, SMS_HEADER);
  if (isNew) [2, 3, 4, 6, 8, 9].forEach(function (c) { sheet.getRange(1, c, sheet.getMaxRows(), 1).setNumberFormat('@'); });
  return sheet;
}

function readSmsLogs_(sheet) {
  return sheet.getDataRange().getValues().slice(1).map(function (v) {
    return { time: toMs_(v[0]), respondentId: String(v[1]), phone: String(v[3]), status: String(v[6]), facts: String(v[7]) };
  });
}

// 솔라피에 한 건 보낸다. 접수되면 '', 아니면 이유.
function sendSms_(props, to, text) {
  var date = new Date(now_()).toISOString();
  var salt = Utilities.getUuid().replace(/-/g, '');
  var signature = Utilities.computeHmacSha256Signature(date + salt, props.SOLAPI_SECRET)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  try {
    var res = UrlFetchApp.fetch(props.SMS_RELAY_URL.replace(/\/+$/, '') + '/messages/v4/send-many/detail', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'HMAC-SHA256 apiKey=' + props.SOLAPI_KEY + ', date=' + date + ', salt=' + salt + ', signature=' + signature,
        'X-Relay-Token': props.SMS_RELAY_TOKEN,
      },
      payload: JSON.stringify({ messages: [{ to: to, from: props.SMS_FROM.replace(/\D/g, ''), text: text }] }),
      muteHttpExceptions: true,
    });
    var code = res.getResponseCode();
    if (code !== 200) return code + ' ' + res.getContentText().slice(0, 200);
    var failed = JSON.parse(res.getContentText()).failedMessageList || [];
    return failed.length ? failed[0].statusCode + ' ' + failed[0].statusMessage : '';
  } catch (err) {
    return String(err).slice(0, 200);
  }
}

// 5분마다 도는 함수.
function smsTick() {
  var start = Number(PropertiesService.getScriptProperties().getProperty('SMS_START'));
  if (!start) return;
  var lock = LockService.getDocumentLock(); // 회신 저장이 쓰는 잠금과 다른 것이라 하객을 기다리게 하지 않는다
  if (!lock.tryLock(1000)) return;
  try {
    var props = smsProps_();
    var sheet = smsSheet_();
    planSms(readRsvpRows_(), readSmsLogs_(sheet), start, now_()).forEach(function (m) {
      // 보내기 전에 먼저 적는다. 중간에 멈춰도 같은 문자가 두 번 가지 않는다.
      sheet.appendRow([new Date(now_()), m.respondentId, m.name, m.phone, m.kind, m.text, '보내는 중', m.facts, '']);
      var row = sheet.getLastRow();
      SpreadsheetApp.flush();
      var error = sendSms_(props, m.phone, m.text);
      sheet.getRange(row, 7, 1, 1).setValues([[error ? '실패' : '접수']]);
      sheet.getRange(row, 9, 1, 1).setValues([[error]]);
    });
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function smsClearTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'smsTick') ScriptApp.deleteTrigger(t);
  });
}

// 켜기 전 시험: 발신번호(내 휴대폰)로 견본 한 통만 보낸다.
function smsTest() {
  var props = smsProps_();
  var sample = { name: '홍길동', attend: 'performance', count: 2, entryTime: '', meal: true, mealCount: 2 };
  var error = sendSms_(props, props.SMS_FROM.replace(/\D/g, ''), smsText('확정', sample));
  if (error) throw new Error('문자를 보내지 못했어요: ' + error);
  Logger.log('보냈어요. 휴대폰을 확인해 주세요.');
}

// 켜기. 처음 켠 시각을 기억해, 그전에 들어온 회신에는 보내지 않는다.
function smsStart() {
  smsProps_();
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SMS_START')) p.setProperty('SMS_START', String(now_()));
  smsClearTriggers_();
  ScriptApp.newTrigger('smsTick').timeBased().everyMinutes(5).create();
}

// 끄기. 다시 켜면 꺼져 있던 동안의 회신에도 문자가 간다.
function smsStop() {
  smsClearTriggers_();
}
