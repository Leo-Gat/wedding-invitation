// 참석 팝업. 아래 '참석 여부 등록' 버튼을 누르거나, 프로필까지 내려오면 한 번 저절로 열린다. 하객이 쓴 값은 모두 textContent·value로만 다룬다.
import { ENTRY_TIMES, ATTEND_LABEL, ATTEND_LABEL_EN, choicesFor, performanceClosed, exhibitionClosed, closedTimes, heldSeats, fieldsFor, toPayload, reasonMessage, reasonMessageEn, missingField, startForm, createArrivalWatcher } from './rules.js';
import { t, onLangChange } from './i18n.js';

const SUB_LABEL = {
  performance: '오후 2시 B동 1층 로비를 통해 입장',
  exhibition: '오후 4시 ~ 5시 B동 1층 로비를 통해 입장',
};

const SUB_LABEL_EN = {
  performance: '2:00 PM. Enter through the 1F lobby of Building B',
  exhibition: '4:00 – 5:00 PM. Enter through the 1F lobby of Building B',
};

const submitLabel = () => t('참석 여부 보내기', 'Send RSVP');
const sendingLabel = () => t('보내는 중…', 'Sending…');

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function respondentId() {
  let id = localStorage.getItem('respondentId');
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem('respondentId', id);
  }
  return id;
}

// 정원이 찼을 때 참석 버튼 아래에 나오는 안내
const PERFORMANCE_FULL = '결혼공연이 모두 마감되었습니다.';
const PERFORMANCE_FULL_EN = 'The performance is fully booked.';
const EXHIBITION_FULL = '결혼전시가 모두 마감되었습니다.';
const EXHIBITION_FULL_EN = 'The exhibition is fully booked.';

export function initPopup(api, initialStatus, key) {
  let status = initialStatus;
  let saved = load('rsvp');
  let form = startForm(saved);
  let sending = false;
  let opened = false; // 이번에 들어와서 팝업을 한 번이라도 열었는지
  let say = () => ''; // 아래쪽 안내 한 줄. 말을 바꿔도 다시 적을 수 있게 함수로 둔다

  // 뼈대
  const overlay = el('div', { class: 'rsvp-overlay', hidden: '' });
  const sheet = el('div', { class: 'rsvp-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rsvp-title' });
  const close = el('button', { class: 'rsvp-close', type: 'button', 'aria-label': '' }, '×');
  const title = el('h2', { class: 'rsvp-title', id: 'rsvp-title' });
  const fieldsBox = el('div', { class: 'rsvp-fields' });
  const message = el('p', { class: 'rsvp-message', role: 'alert' });
  const submit = el('button', { class: 'rsvp-submit', type: 'button' });
  // 칸만 스크롤하고, 제목·닫기와 보내기 버튼은 늘 제자리에 둔다.
  const scroll = el('div', { class: 'rsvp-scroll' });
  scroll.append(fieldsBox);
  const foot = el('div', { class: 'rsvp-foot' });
  foot.append(message, submit);
  sheet.append(title, close, scroll, foot);
  // 아래에 칸이 더 남아 있으면 화살표로 알린다.
  const showMore = () => foot.classList.toggle('more', scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 8);
  scroll.addEventListener('scroll', showMore, { passive: true });
  new ResizeObserver(showMore).observe(scroll);
  new ResizeObserver(showMore).observe(fieldsBox);
  overlay.append(sheet);

  const fab = el('button', { class: 'rsvp-fab', type: 'button' });
  document.body.append(overlay, fab);

  function setMessage(fn) {
    say = fn;
    message.textContent = say();
  }

  // 늘 떠 있는 글자(제목·버튼). 처음 한 번, 그리고 말을 바꿀 때마다 적는다.
  function labelFrame() {
    title.textContent = t('참석 여부', 'RSVP');
    close.setAttribute('aria-label', t('닫기', 'Close'));
    submit.textContent = sending ? sendingLabel() : submitLabel();
    fab.textContent = t('참석 여부 등록', 'RSVP');
    message.textContent = say();
  }
  labelFrame();
  onLangChange(() => {
    const sent = submit.hidden; // 다 보낸 뒤 숨긴 버튼이 되살아나지 않게
    render();
    submit.hidden = sent;
    labelFrame();
  });

  // 작은 부품. closed에 든 값은 정원이 차서 눌리지 않는다.
  function toggleGroup(name, options, current, onPick, closed = []) {
    const g = el('div', { class: 'rsvp-toggle', role: 'radiogroup', 'aria-label': name });
    for (const [value, label] of options) {
      const b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(current === value) }, label);
      b.disabled = closed.includes(value);
      if (current === value) b.classList.add('on');
      b.addEventListener('click', () => onPick(value));
      g.append(b);
    }
    return g;
  }

  // 왼쪽 이름표, 오른쪽 입력. 도움말은 입력 아래 작게.
  function row(label, control, help) {
    const r = el('div', { class: 'rsvp-row' });
    r.append(el('p', { class: 'rsvp-label' }, label), control);
    if (help) r.append(el('p', { class: 'rsvp-help' }, help));
    return r;
  }

  function textInput(field, attrs) {
    const input = el('input', { class: 'rsvp-input', ...attrs });
    input.value = form[field] ?? '';
    input.addEventListener('input', () => { form[field] = input.value; setMessage(() => ''); });
    return input;
  }

  // '본인 포함 총 [ ] 명' 한 줄
  function countInput(field, label, cls) {
    const box = el('div', { class: cls });
    const input = textInput(field, { type: 'text', inputmode: 'numeric', maxlength: '2', 'aria-label': label });
    box.append(el('span', {}, t('본인 포함 총', 'Total, including you')), input, el('span', {}, t('명', '')));
    return { box, input };
  }

  // 그리기: 측 → 참석 → (입장 시각) → 성함 → 전화번호 → (공연 참석 인원) → 식사 → (식사 인원)
  function render() {
    const choices = choicesFor(status);
    const noPerformance = performanceClosed(status, saved);
    const noExhibition = exhibitionClosed(status, saved);
    const fullTimes = closedTimes(status, saved);
    const closed = [...(noPerformance ? ['performance'] : []), ...(noExhibition ? ['exhibition'] : [])];
    if (form.attend && (!choices.includes(form.attend) || closed.includes(form.attend))) form.attend = null;
    if (fullTimes.includes(form.entryTime)) form.entryTime = null;

    fieldsBox.replaceChildren();
    const side = toggleGroup(t('측', 'Side'), [['bride', t('신부측', 'Bride’s side')], ['groom', t('신랑측', 'Groom’s side')]], form.side, (v) => { form.side = v; render(); });
    side.classList.add('rsvp-side');
    fieldsBox.append(side);

    const attend = toggleGroup(t('참석', 'Attending'), choices.map((c) => [c, t(ATTEND_LABEL, ATTEND_LABEL_EN)[c]]), form.attend, (v) => { form.attend = v; setMessage(() => ''); render(); }, closed);
    const attendRow = row(t('참석', 'Attending'), attend, t(SUB_LABEL, SUB_LABEL_EN)[form.attend]);
    if (noPerformance) attendRow.append(el('p', { class: 'rsvp-help' }, t(PERFORMANCE_FULL, PERFORMANCE_FULL_EN)));
    if (noExhibition) attendRow.append(el('p', { class: 'rsvp-help' }, t(EXHIBITION_FULL, EXHIBITION_FULL_EN)));
    fieldsBox.append(attendRow);

    submit.hidden = !form.attend;
    if (!form.attend) return;
    const fields = fieldsFor(form.attend);

    if (fields.includes('entryTime')) {
      fieldsBox.append(row(t('입장 시각', 'Arrival'), toggleGroup(t('입장 시각', 'Arrival time'), ENTRY_TIMES.map((v) => [v, `${Number(v.slice(0, 2)) - 12}${v.slice(2)}`]), form.entryTime, (v) => { form.entryTime = v; render(); }, fullTimes), t('식사는 6시까지 가능해요', 'The meal is served until 6 PM')));
    }
    fieldsBox.append(row(t('성함', 'Name'), textInput('name', { type: 'text', maxlength: '30', autocomplete: 'off' })));
    if (fields.includes('phone')) {
      fieldsBox.append(row(t('전화번호', 'Phone'), textInput('phone', { type: 'tel', inputmode: 'tel', maxlength: '24', autocomplete: 'tel', placeholder: t('선택', 'Optional') })));
    }
    let mealInput = null;
    if (fields.includes('count')) {
      // 좌석 수(공연 120명)를 세는 인원. 식사 인원은 따로 고치기 전까지 이 숫자를 따라간다.
      const label = t('좌석', 'Seats');
      const { box, input } = countInput('count', label, 'rsvp-count');
      let before = String(form.count);
      input.addEventListener('input', () => {
        if (form.mealCount === '' || String(form.mealCount) === before) {
          form.mealCount = input.value;
          if (mealInput) mealInput.value = input.value;
        }
        before = input.value;
      });
      fieldsBox.append(row(label, box, t('아기는 따로 자리가 필요할 때만 함께 세어 주세요', 'Count babies only if they need their own seat')));
    }
    if (fields.includes('meal')) {
      const meal = row(t('식사', 'Meal'), toggleGroup(t('식사', 'Meal'), [[true, t('예정', 'Yes')], [false, t('미예정', 'No')]], form.meal, (v) => {
        form.meal = v;
        if (v && form.mealCount === '' && fields.includes('count')) form.mealCount = form.count;
        render();
        if (v) scroll.scrollTop = scroll.scrollHeight; // 새로 생긴 식사 인원 칸이 가려지지 않게
      }));
      // 식사 인원은 식사에 딸린 정보처럼 식사 버튼 바로 아래에 작게 적는다.
      if (form.meal) {
        const { box, input } = countInput('mealCount', t('식사 인원', 'Number of meals'), 'rsvp-count rsvp-count-sub');
        mealInput = input;
        meal.append(box);
      }
      fieldsBox.append(meal);
    }
  }

  // 열고 닫기
  function update(s) {
    if (!s.ok || sending) return;
    status = s;
    if (!overlay.hidden) render();
  }
  function open(gently = false) {
    opened = true;
    overlay.classList.toggle('gently', gently);
    setMessage(() => '');
    render();
    overlay.hidden = false;
    scroll.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    // 그사이 공연 자리가 찼을 수 있어 상태를 다시 받아 온다.
    api.status(key).then(update);
  }
  function hide() {
    overlay.hidden = true;
    document.body.style.overflow = '';
  }

  close.addEventListener('click', hide);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !overlay.hidden) hide(); });
  fab.addEventListener('click', () => open());

  document.querySelectorAll('.rsvp-inline').forEach((b) => b.addEventListener('click', () => open()));

  // 프로필까지 내려오면 한 번 저절로, 천천히 뜬다. 이미 열어 봤거나 회신한 손님에게는 띄우지 않는다.
  // 넘기던 화면이 뚝 끊기지 않게 스크롤이 멎기를 기다리되, 1.2초를 넘기지는 않는다.
  const profile = document.getElementById('profile');
  const arrived = createArrivalWatcher();
  const otherPopup = () => document.querySelector('.lightbox:not([hidden]), .donation-popup:not([hidden])');
  let timer = 0;
  let latest = 0;
  window.addEventListener('scroll', () => {
    if (arrived(profile.getBoundingClientRect().top, window.innerHeight)) latest = Date.now() + 1200;
    if (!latest) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      latest = 0;
      if (!opened && !saved && !otherPopup()) open(true);
    }, Math.max(0, Math.min(350, latest - Date.now())));
  }, { passive: true });

  // 그때의 차수·지난 회신을 붙잡아 두고, 말만 나중에 고른다.
  function sayReason(reason, field, previous, left) {
    const wave = status.wave;
    const noExhibition = exhibitionClosed(status, previous);
    setMessage(() => t(reasonMessage, reasonMessageEn)(reason, wave, field, previous, left, noExhibition));
  }

  submit.addEventListener('click', async () => {
    if (sending) return;
    const missing = missingField(form);
    if (missing) { sayReason('invalid', missing); return; }

    sending = true;
    submit.disabled = true;
    submit.textContent = sendingLabel();
    setMessage(() => '');
    const res = await api.submitRsvp(toPayload(form, respondentId(), key));
    sending = false;
    submit.disabled = false;
    submit.textContent = submitLabel();

    if (res.ok) {
      const keep = { ...form, count: form.count === '' ? '' : Number(form.count), mealCount: form.mealCount === '' ? '' : Number(form.mealCount) };
      localStorage.setItem('rsvp', JSON.stringify(keep));
      saved = keep;
      setMessage(() => t('고맙습니다. 잘 받았어요.', 'Thank you. We have received your RSVP.'));
      submit.hidden = true;
      setTimeout(hide, 1500);
      return;
    }
    // left: 이 손님이 쓸 수 있는 남은 자리. 남아 있으면 적은 것을 그대로 두고 인원만 고치게 한다.
    if (res.reason === 'full' && res.field === 'entryTime') {
      status = { ...status, fullTimes: [...(status.fullTimes ?? []), form.entryTime] };
      render();
    } else if (res.reason === 'full' && !(res.left > heldSeats(saved))) {
      if (!res.left) status = { ...status, performanceOpen: false };
      if (saved?.attend === 'performance') { // 이미 잡아 둔 자리는 그대로다
        form.count = saved.count;
        if (Number(form.mealCount) > saved.count) form.mealCount = saved.count;
      }
      render();
    }
    sayReason(res.reason, res.field, saved, res.left);
  });

  return { update };
}
