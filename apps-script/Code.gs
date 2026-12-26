// 웹 앱 접착 코드: 시트를 읽고 쓰고, 판단은 Logic.gs에 맡긴다.

var RSVP_SHEET = '회신';
var GUESTBOOK_SHEET = '방명록';
var SUMMARY_SHEET = '집계';
var RSVP_HEADER = ['시각', '회신ID', '차수', '측', '성함', '전화', '참석', '인원', '입장시각', '식사', '식사인원'];
var GUESTBOOK_HEADER = ['시각', '이름', '내용', '숨김'];

var ATTEND_KO = { performance: '공연', exhibition: '전시', absent: '불참' };
var SIDE_KO = { groom: '신랑측', bride: '신부측' };

function now_() {
  return Date.now();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

// 시트는 appendRow 값을 사람이 입력한 것처럼 해석한다('16:00' → 시간, '010…' → 숫자, '=…' → 수식).
// 자유 입력·시각 칸은 일반 텍스트 서식으로 둔다(열 번호, 1부터).
var TEXT_COLUMNS = { '회신': [5, 6, 9], '방명록': [2, 3] };

function ensureSheet_(name, header) {
  var sheet = ss_().getSheetByName(name) || ss_().insertSheet(name);
  if (header && sheet.getLastRow() === 0) {
    sheet.appendRow(header);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function setTextColumns_(sheet, name) {
  (TEXT_COLUMNS[name] || []).forEach(function (col) {
    sheet.getRange(1, col, sheet.getMaxRows(), 1).setNumberFormat('@');
  });
}

// 수식으로 해석될 수 있는 글은 앞에 작은따옴표를 붙여 글자로 둔다. 읽을 때 되돌린다.
function safeText_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function unsafeText_(v) {
  var s = String(v == null ? '' : v);
  return /^'[=+\-@]/.test(s) ? s.slice(1) : s;
}

// 손으로 넣은 '16:00'은 시간 값으로 읽힐 수 있어 'HH:mm' 글자로 되돌린다.
function entryTimeText_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm');
  return String(v || '');
}

// 처음 한 번 실행: 시트를 만들고 1차 키를 정해 로그에 1차 링크 꼬리를 찍는다. 다시 돌려도 안전하다.
function setup() {
  setTextColumns_(ensureSheet_(RSVP_SHEET, RSVP_HEADER), RSVP_SHEET);
  setTextColumns_(ensureSheet_(GUESTBOOK_SHEET, GUESTBOOK_HEADER), GUESTBOOK_SHEET);
  ensureSheet_(SUMMARY_SHEET, null);
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('WAVE1_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty('WAVE1_KEY', key);
  }
  Logger.log('1차 링크 꼬리: ?k=' + key);
}

function waveOf_(key) {
  var wave1 = PropertiesService.getScriptProperties().getProperty('WAVE1_KEY');
  return wave1 && key === wave1 ? 1 : 2;
}

function invert_(map, value) {
  for (var k in map) if (map[k] === value) return k;
  return '';
}

function toMs_(v) {
  var ms = v instanceof Date ? v.getTime() : new Date(v).getTime();
  return isNaN(ms) ? 0 : ms;
}

// 시트 행 → Logic.gs 행 객체. 손으로 넣어 회신ID가 빈 줄은 줄마다 다른 사람으로 본다.
function readRsvpRows_() {
  var values = ensureSheet_(RSVP_SHEET, RSVP_HEADER).getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var v = values[i];
    var meal = v[9] === '예' || v[9] === true;
    rows.push({
      time: toMs_(v[0]),
      respondentId: String(v[1] || '') || 'sheet-row-' + (i + 1),
      wave: Number(v[2]) || 1,
      side: invert_(SIDE_KO, v[3]),
      name: unsafeText_(v[4]),
      phone: unsafeText_(v[5]),
      attend: invert_(ATTEND_KO, v[6]),
      count: Number(v[7]) || 0,
      entryTime: entryTimeText_(v[8]),
      meal: meal,
      mealCount: meal ? Number(v[10]) || 0 : 0,
    });
  }
  return rows;
}

function appendRsvp_(r, nowMs) {
  ensureSheet_(RSVP_SHEET, RSVP_HEADER).appendRow([
    new Date(nowMs), r.respondentId, r.wave, SIDE_KO[r.side], safeText_(r.name), r.phone,
    ATTEND_KO[r.attend], r.count, r.entryTime, r.attend === 'absent' ? '' : (r.meal ? '예' : '아니오'), r.mealCount,
  ]);
}

function rewriteSummary_(rows, nowMs) {
  var s = summarize(rows);
  var table = [['항목', '인원', '식사'], ['공연', s.performance.people, s.performance.meals]];
  ENTRY_TIMES.forEach(function (t) {
    table.push(['전시 ' + t, s.exhibition[t].people, s.exhibition[t].meals]);
  });
  table.push(['식사 합계', '', s.meals]);
  table.push(['불참', s.absent, '']);
  table.push(['남은 공연 자리', s.seatsLeft, '']);
  table.push(['마지막 갱신', new Date(nowMs), '']);
  var sheet = ensureSheet_(SUMMARY_SHEET, null);
  sheet.clear();
  sheet.getRange(1, 1, table.length, 3).setValues(table);
}

function readGuestbookRows_() {
  var values = ensureSheet_(GUESTBOOK_SHEET, GUESTBOOK_HEADER).getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    rows.push({ time: toMs_(values[i][0]), name: unsafeText_(values[i][1]), message: unsafeText_(values[i][2]), hidden: values[i][3] === true });
  }
  return rows;
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'status') {
    var st = publicStatus(readRsvpRows_(), waveOf_(p.k));
    return json_({ ok: true, wave: st.wave, performanceOpen: st.performanceOpen, fullTimes: st.fullTimes });
  }
  if (p.action === 'guestbook') {
    return json_({ ok: true, entries: publicGuestbook(readGuestbookRows_()) });
  }
  return json_({ ok: false, reason: 'invalid', field: 'action' });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, reason: 'invalid', field: 'body' });
  }
  if (body && body.action === 'rsvp') return json_(handleRsvp_(body));
  if (body && body.action === 'guestbook') return json_(handleGuestbook_(body));
  return json_({ ok: false, reason: 'invalid', field: 'action' });
}

function handleRsvp_(body) {
  var req = {
    respondentId: body.respondentId, wave: waveOf_(body.key), side: body.side, name: body.name,
    phone: body.phone, attend: body.attend, count: body.count, entryTime: body.entryTime,
    meal: body.meal, mealCount: body.mealCount,
  };
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return { ok: false, reason: 'network' };
  }
  try {
    var nowMs = now_();
    var rows = readRsvpRows_();
    var decision = decideRsvp(rows, req);
    if (!decision.ok) return decision;
    var clean = normalizeRsvp(req);
    appendRsvp_(clean, nowMs);
    clean.time = nowMs;
    rows.push(clean);
    rewriteSummary_(rows, nowMs);
    return { ok: true };
  } finally {
    // 쓰기를 확정한 뒤에 잠금을 풀어야 다음 사람이 이 회신을 보고 자리를 센다.
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function handleGuestbook_(body) {
  var entry = { name: body.name, message: body.message };
  var v = validateGuestbook(entry);
  if (!v.ok) return v;
  var sheet = ensureSheet_(GUESTBOOK_SHEET, GUESTBOOK_HEADER);
  sheet.appendRow([new Date(now_()), safeText_(entry.name.trim()), safeText_(entry.message.trim()), false]);
  sheet.getRange(sheet.getLastRow(), 4).insertCheckboxes();
  return { ok: true };
}
