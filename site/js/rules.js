// 화면 쪽 순수 규칙. DOM을 모른다.

export const ATTEND_LABEL = {
  performance: '결혼공연',
  exhibition: '결혼전시',
  absent: '불참석',
};

export const ATTEND_LABEL_EN = {
  performance: 'Performance',
  exhibition: 'Exhibition',
  absent: 'Decline',
};

export function choicesFor({ wave }) {
  return wave === 1 ? ['performance', 'exhibition', 'absent'] : ['exhibition', 'absent'];
}

// 전시 입장 시각(20분 단위). 바꾸면 서버(apps-script/Logic.gs의 ENTRY_TIMES)도 함께 바꾸고 다시 배포해야 회신이 저장된다.
export const ENTRY_TIMES = ['16:00', '16:20', '16:40', '17:00'];

// 공연은 좌석이 있어 참석 인원을 묻고, 전시는 등록 1건을 1명으로 세므로 묻지 않는다. 식사 인원은 식사 예정일 때만 묻는다.
export function fieldsFor(attend) {
  if (attend === 'absent') return ['side', 'name', 'phone'];
  if (attend === 'exhibition') return ['side', 'entryTime', 'name', 'phone', 'meal', 'mealCount'];
  return ['side', 'name', 'phone', 'count', 'meal', 'mealCount'];
}

// 해외 번호(+1 (415) 555-1234)도 받는다. 서버는 숫자와 -만 받으므로 +는 국제전화 앞자리 00으로 바꾼다.
export function cleanPhone(phone) {
  const s = String(phone ?? '').trim();
  return s.startsWith('+') ? `00${s.replace(/[\s().+-]/g, '')}` : s;
}

// 보이는 칸만 담아 서버 본문을 만든다. 숫자 칸은 숫자로 바꾼다.
export function toPayload(form, respondentId, key) {
  const payload = { action: 'rsvp', key: key || '', respondentId, attend: form.attend };
  for (const f of fieldsFor(form.attend)) {
    if (f === 'count') payload[f] = Number(form[f]);
    else if (f === 'mealCount') { if (form.meal === true) payload[f] = Number(form[f]); }
    else if (f === 'meal') payload[f] = form.meal === true;
    else if (f === 'phone') payload[f] = cleanPhone(form[f]);
    else payload[f] = form[f] ?? '';
  }
  // 전시 인원은 서버가 늘 1명으로 센다. 예전 서버 코드는 식사 인원보다 작은 인원을 거절하므로 그만큼 적어 보낸다.
  if (form.attend === 'exhibition') payload.count = payload.mealCount ?? 1;
  return payload;
}

const DAY = 86400000;

function kstDayNumber(ms) {
  return Math.floor((ms + 9 * 3600000) / DAY);
}

export function daysUntil(targetIso, nowMs) {
  const [y, m, d] = targetIso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY - kstDayNumber(nowMs);
}

// 달력 아래 손글씨 디데이. 예식이 지나면 아무것도 쓰지 않는다.
export function ddayLabel(left) {
  if (left > 0) return `D-${left}`;
  return left === 0 ? 'D-Day' : '';
}

export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array(first).fill(null);
  for (let d = 1; d <= last; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const FIELD_MESSAGE = {
  attend: '어떻게 함께하실지 골라 주세요.',
  side: '신랑측·신부측을 골라 주세요.',
  name: '성함을 적어 주세요.',
  count: '좌석은 1~10명으로 적어 주세요.',
  meal: '식사 여부를 골라 주세요.',
  mealCount: '식사 인원은 1~10명으로 적어 주세요.',
  mealOver: '식사 인원은 좌석 수보다 많을 수 없어요.',
  entryTime: '입장 시각을 골라 주세요.',
  phone: '전화번호를 숫자로 적어 주세요.',
  message: '남길 말을 적어 주세요.',
};

const CHECK_AGAIN = '다시 한번 확인해 주세요.';

const FIELD_MESSAGE_EN = {
  attend: 'Please choose how you will join us.',
  side: 'Please choose the bride’s or groom’s side.',
  name: 'Please enter your name.',
  count: 'Please enter a number of seats from 1 to 10.',
  meal: 'Please let us know about the meal.',
  mealCount: 'Please enter a number of meals from 1 to 10.',
  mealOver: 'The meal count can’t be larger than the number of seats.',
  entryTime: 'Please choose your arrival time.',
  phone: 'Please check the phone number.',
  message: 'Please write a message.',
};

const CHECK_AGAIN_EN = 'Please check your answers once more.';

// 이미 잡아 둔 공연 자리 수. 서버가 알려 주는 left(이 사람이 쓸 수 있는 자리)가 이보다 많아야 더 늘릴 수 있다.
export function heldSeats(previous) {
  return previous?.attend === 'performance' ? previous.count : 0;
}

export function reasonMessageEn(reason, wave, field, previous, left = 0, noExhibition = false) {
  if (reason === 'network') return 'The connection is unstable. Please send it again.';
  if (reason === 'full' && field === 'entryTime') return noExhibition ? 'The exhibition has just filled up.' : 'This arrival time is now full. Please choose another time.';
  if (reason === 'full' && left > heldSeats(previous)) return `Only ${left} seats are available for the performance. Please check your party size.`;
  if (reason === 'full' && previous?.attend === 'performance') {
    return `Your performance booking (party of ${previous.count}) is unchanged. No more seats can be added.`;
  }
  if (reason === 'full' && wave === 1) return noExhibition ? 'The performance is fully booked.' : 'The performance is fully booked. Would you join us at the exhibition instead?';
  if (reason === 'invalid') return FIELD_MESSAGE_EN[field] || CHECK_AGAIN_EN;
  return CHECK_AGAIN_EN;
}

// noExhibition: 전시도 모두 찼으면 다른 시각이나 전시를 권하지 않는다.
export function reasonMessage(reason, wave, field, previous, left = 0, noExhibition = false) {
  if (reason === 'network') return '연결이 잠시 불안해요. 다시 보내 주세요.';
  if (reason === 'full' && field === 'entryTime') return noExhibition ? '방금 전시 자리가 모두 찼어요.' : '이 시각은 자리가 모두 찼어요. 다른 시각을 골라 주세요.';
  if (reason === 'full' && left > heldSeats(previous)) return `공연은 ${left}명까지 자리가 있어요. 인원을 다시 확인해 주세요.`;
  if (reason === 'full' && previous?.attend === 'performance') {
    return `지금 공연 인원 ${previous.count}명은 그대로예요. 더 늘릴 자리는 없어요.`;
  }
  if (reason === 'full' && wave === 1 && noExhibition) return '공연 자리가 모두 찼어요.';
  if (reason === 'full') return wave === 1 ? '공연 자리가 모두 찼어요. 결혼전시로 함께해 주시겠어요?' : CHECK_AGAIN;
  if (reason === 'invalid') return FIELD_MESSAGE[field] || CHECK_AGAIN;
  return CHECK_AGAIN;
}

// 공연 정원(120명)이 차서 버튼을 눌리지 않게 할지. 이미 공연을 고른 손님은 인원 줄이기·식사 고치기를 할 수 있게 열어 둔다.
export function performanceClosed(status, previous) {
  return status.wave === 1 && !status.performanceOpen && previous?.attend !== 'performance';
}

// 정원(30명)이 차서 눌리지 않게 할 전시 입장 시각. 자기가 이미 고른 시각은 열어 둔다.
export function closedTimes(status, previous) {
  const own = previous?.attend === 'exhibition' ? previous.entryTime : null;
  return (status.fullTimes ?? []).filter((time) => time !== own);
}

// 네 시각이 모두 차서 '결혼전시' 버튼을 눌리지 않게 할지. 이미 전시를 고른 손님은 고칠 수 있게 열어 둔다.
export function exhibitionClosed(status, previous) {
  const closed = closedTimes(status, previous);
  return ENTRY_TIMES.every((time) => closed.includes(time));
}

// 팝업을 처음 그릴 때의 값. 지난 회신은 되살리되, 성함은 남의 이름이 적힌 것처럼 보이지 않게 늘 비워 둔다.
export function startForm(saved) {
  const blank = { attend: null, side: null, name: '', phone: '', count: '', meal: null, mealCount: '', entryTime: null };
  if (!saved) return blank;
  // 없어진 시각(예전 4:30)으로 회신했던 분은 새 시각을 다시 고르게 한다.
  const entryTime = ENTRY_TIMES.includes(saved.entryTime) ? saved.entryTime : null;
  // 식사 인원을 따로 묻기 전의 회신은 인원 모두 식사로 셌다.
  const mealCount = saved.mealCount ?? (saved.meal ? saved.count : '');
  return { ...blank, ...saved, name: '', entryTime, mealCount };
}

// 보내기 전에 빠지거나 틀린 칸. 없으면 null.
export function missingField(form) {
  if (!form.attend) return 'attend';
  const fields = fieldsFor(form.attend);
  if (!form.side) return 'side';
  if (fields.includes('entryTime') && !form.entryTime) return 'entryTime';
  if (!String(form.name || '').trim()) return 'name';
  if (fields.includes('phone') && form.phone && !/^[0-9-]{9,15}$/.test(cleanPhone(form.phone))) return 'phone';
  const upToTen = (v) => /^(10|[1-9])$/.test(String(v ?? '').trim());
  if (fields.includes('count') && !upToTen(form.count)) return 'count';
  if (fields.includes('meal') && typeof form.meal !== 'boolean') return 'meal';
  if (fields.includes('mealCount') && form.meal) {
    if (!upToTen(form.mealCount)) return 'mealCount';
    if (fields.includes('count') && Number(form.mealCount) > Number(form.count)) return 'mealOver';
  }
  return null;
}

// 어떤 구역이 화면 가운데까지 처음 올라왔을 때 한 번만 true. 새로 고침으로 그 아래에서 시작한 것은 치지 않는다.
// top: 화면 위에서 잰 구역의 위치, view: 화면 높이
export function createArrivalWatcher() {
  let armed = false;
  let done = false;
  return (top, view) => {
    const here = top <= view / 2;
    if (!here) armed = true;
    if (!here || !armed || done) return false;
    done = true;
    return true;
  };
}
