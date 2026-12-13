// 화면 쪽 순수 규칙. DOM을 모른다.

export const ATTEND_LABEL = {
  performance: '결혼공연',
  exhibition: '결혼전시',
  absent: '이번엔 함께하기 어려워요',
};

export function choicesFor({ wave, performanceOpen }) {
  return wave === 1 && performanceOpen ? ['performance', 'exhibition', 'absent'] : ['exhibition', 'absent'];
}

export function fieldsFor(attend) {
  if (attend === 'absent') return ['side', 'name'];
  if (attend === 'exhibition') return ['side', 'name', 'count', 'entryTime', 'meal', 'mealCount', 'phone'];
  return ['side', 'name', 'count', 'meal', 'mealCount', 'phone'];
}

// 보이는 칸만 담아 서버 본문을 만든다. 숫자 칸은 숫자로 바꾼다.
export function toPayload(form, respondentId, key) {
  const payload = { action: 'rsvp', key: key || '', respondentId, attend: form.attend };
  for (const f of fieldsFor(form.attend)) {
    if (f === 'mealCount' && form.meal !== true) continue;
    if (f === 'count' || f === 'mealCount') payload[f] = Number(form[f]);
    else if (f === 'meal') payload[f] = form.meal === true;
    else payload[f] = form[f] ?? '';
  }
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
  side: '신랑측·신부측을 골라 주세요.',
  name: '성함을 적어 주세요.',
  count: '인원은 1~10명으로 적어 주세요.',
  meal: '식사 여부를 골라 주세요.',
  mealCount: '식사 인원은 참석 인원보다 많을 수 없어요.',
  entryTime: '입장 시각을 골라 주세요.',
  phone: '전화번호는 숫자와 - 로 적어 주세요.',
  message: '남길 말을 적어 주세요.',
};

const CHECK_AGAIN = '다시 한번 확인해 주세요.';

export function reasonMessage(reason, wave, field) {
  if (reason === 'network') return '연결이 잠시 불안해요. 다시 보내 주세요.';
  if (reason === 'full') return wave === 1 ? '공연 자리가 모두 찼어요. 결혼전시로 함께해 주시겠어요?' : CHECK_AGAIN;
  if (reason === 'closed') return wave === 1 ? '공연 회신은 2월 24일까지였어요. 결혼전시로 함께해 주시겠어요?' : CHECK_AGAIN;
  if (reason === 'invalid') return FIELD_MESSAGE[field] || CHECK_AGAIN;
  return CHECK_AGAIN;
}
