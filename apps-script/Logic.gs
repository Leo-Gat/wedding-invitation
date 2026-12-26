// 서버 판단 규칙. 시트·네트워크를 모르는 순수 함수만 둔다.
// Apps Script와 Node 테스트(vm) 양쪽에서 돌도록 모듈 문법을 쓰지 않고, 상수는 var로 둔다.

var CAP = 120; // 공연 정원(본인 포함 인원의 합, 신랑신부 제외)
var TIME_CAP = 30; // 전시 입장 시각마다의 정원(등록 1건을 1명으로 센다)
var ENTRY_TIMES = ['16:00', '16:20', '16:40', '17:00']; // 전시 입장 시각
var ATTENDS = ['performance', 'exhibition', 'absent'];
var SIDES = ['groom', 'bride'];

function isIntIn_(v, min, max) {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

function textLen_(s) {
  return typeof s === 'string' ? s.trim().length : 0;
}

function invalid_(field) {
  return { ok: false, reason: 'invalid', field: field };
}

function validateRsvp(req) {
  if (!req || typeof req !== 'object') return invalid_('attend');
  if (typeof req.respondentId !== 'string' || req.respondentId.length < 8 || req.respondentId.length > 64) return invalid_('respondentId');
  if (ATTENDS.indexOf(req.attend) < 0) return invalid_('attend');
  if (SIDES.indexOf(req.side) < 0) return invalid_('side');
  var n = textLen_(req.name);
  if (n < 1 || n > 30) return invalid_('name');
  if (req.phone !== undefined && req.phone !== '' && !(typeof req.phone === 'string' && /^[0-9-]{9,15}$/.test(req.phone))) return invalid_('phone');
  if (req.attend === 'absent') return { ok: true };

  // 공연은 좌석 수라 인원을 꼭 받고, 전시는 등록 1건이 1명이라 인원을 보지 않는다.
  var performance = req.attend === 'performance';
  if (performance && !isIntIn_(req.count, 1, 10)) return invalid_('count');
  if (typeof req.meal !== 'boolean') return invalid_('meal');
  if (req.meal && !isIntIn_(req.mealCount, 1, performance ? req.count : 10)) return invalid_('mealCount');
  if (req.attend === 'exhibition' && ENTRY_TIMES.indexOf(req.entryTime) < 0) return invalid_('entryTime');
  return { ok: true };
}

// 한 회신을 몇 명으로 세는지. 전시는 시트에 적힌 인원과 상관없이 1명.
function peopleOf(r) {
  if (r.attend === 'absent') return 0;
  return r.attend === 'exhibition' ? 1 : r.count;
}

// 저장하기 전에 보이지 않는 칸을 비우고 이름의 앞뒤 공백을 지운다(검증을 통과한 요청만).
function normalizeRsvp(req) {
  var going = req.attend !== 'absent';
  var meal = going && req.meal === true;
  return {
    respondentId: req.respondentId,
    wave: req.wave,
    side: req.side,
    name: req.name.trim(),
    phone: req.phone || '',
    attend: req.attend,
    count: peopleOf(req),
    entryTime: req.attend === 'exhibition' ? req.entryTime : '',
    meal: meal,
    mealCount: meal ? req.mealCount : 0,
  };
}

// 같은 회신ID에서 시각이 가장 늦은 행만 남긴다. 시각이 같으면 뒤에 있는 행.
// 두 사람이 시트를 정렬해도 결과가 같도록 줄 순서가 아니라 시각을 본다.
function latestByRespondent(rows) {
  var last = {};
  var order = [];
  for (var i = 0; i < rows.length; i++) {
    var id = rows[i].respondentId;
    if (!(id in last)) order.push(id);
    if (!(id in last) || rows[i].time >= last[id].time) last[id] = rows[i];
  }
  return order.map(function (id) { return last[id]; });
}

function seatsTaken(rows, exceptRespondentId) {
  return latestByRespondent(rows).reduce(function (sum, r) {
    if (r.attend !== 'performance' || r.respondentId === exceptRespondentId) return sum;
    return sum + r.count;
  }, 0);
}

function timeTaken(rows, entryTime, exceptRespondentId) {
  return latestByRespondent(rows).reduce(function (sum, r) {
    if (r.attend !== 'exhibition' || r.entryTime !== entryTime || r.respondentId === exceptRespondentId) return sum;
    return sum + peopleOf(r);
  }, 0);
}

function previousOf_(rows, respondentId) {
  var found = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].respondentId === respondentId && (!found || rows[i].time >= found.time)) found = rows[i];
  }
  return found;
}

// 공연 정원이 넘치면 full과 함께 이 사람이 쓸 수 있는 남은 자리(left)를 알려 준다. 전시는 field가 entryTime.
function decideRsvp(rows, req) {
  var v = validateRsvp(req);
  if (!v.ok) return v;
  if (req.attend === 'absent') return { ok: true };
  var performance = req.attend === 'performance';
  if (performance && req.wave !== 1) return invalid_('attend');

  // 이미 잡아 둔 자리를 그대로 두거나 줄이는 것은 정원이 찼어도 받는다.
  var prev = previousOf_(rows, req.respondentId);
  if (prev && prev.attend === req.attend && (performance ? req.count <= prev.count : prev.entryTime === req.entryTime)) return { ok: true };

  if (!performance) {
    if (timeTaken(rows, req.entryTime, req.respondentId) < TIME_CAP) return { ok: true };
    return { ok: false, reason: 'full', field: 'entryTime' };
  }
  var left = CAP - seatsTaken(rows, req.respondentId);
  if (req.count <= left) return { ok: true };
  return { ok: false, reason: 'full', left: Math.max(0, left) };
}

function summarize(rows) {
  var out = { performance: { people: 0, meals: 0 }, exhibition: {}, meals: 0, absent: 0, seatsLeft: 0 };
  ENTRY_TIMES.forEach(function (t) { out.exhibition[t] = { people: 0, meals: 0 }; });
  latestByRespondent(rows).forEach(function (r) {
    if (r.attend === 'absent') { out.absent += 1; return; }
    var bucket = r.attend === 'performance' ? out.performance : out.exhibition[r.entryTime];
    if (!bucket) return;
    var meals = r.meal ? r.mealCount : 0;
    bucket.people += peopleOf(r);
    bucket.meals += meals;
    out.meals += meals;
  });
  out.seatsLeft = CAP - seatsTaken(rows);
  return out;
}

function publicStatus(rows, wave) {
  return {
    wave: wave,
    performanceOpen: wave === 1 && seatsTaken(rows) < CAP,
    fullTimes: ENTRY_TIMES.filter(function (t) { return timeTaken(rows, t) >= TIME_CAP; }),
  };
}

function validateGuestbook(entry) {
  var n = textLen_(entry && entry.name);
  if (n < 1 || n > 20) return invalid_('name');
  var m = textLen_(entry && entry.message);
  if (m < 1 || m > 300) return invalid_('message');
  return { ok: true };
}

function kstDate_(ms) {
  return new Date(ms + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '.');
}

function publicGuestbook(rows) {
  return rows
    .filter(function (r) { return !r.hidden; })
    .slice()
    .sort(function (a, b) { return b.time - a.time; })
    .map(function (r) { return { name: r.name, message: r.message, date: kstDate_(r.time) }; });
}
