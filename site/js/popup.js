// 참석 팝업. 하객이 쓴 값은 모두 textContent·value로만 다룬다.
import { ATTEND_LABEL, popupChoices, fieldsFor, toPayload, reasonMessage, missingField, startForm } from './rules.js';

const SUB_LABEL = {
  performance: '오후 2시 B동 1층 로비를 통해 입장',
  exhibition: '오후 4시 ~ 6시 · B동 3층 대회의실',
};

const SUBMIT_LABEL = '참석 여부 보내기';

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

// 팝업 제목 아래 안내 (12/17 의신 문구). 1차는 공연 회신을 받는 동안만, 그 밖에는 2차 문구.
const SUB_WAVE1 = '두 사람의 첫 장에 소중한 자리를 미리 마련해 두려 합니다.\n2월 24일까지 참석 여부를 전해 주세요.';
const SUB_WAVE2 = '편하신 시간에 오셔서 저희의 시간을 함께 거닐어 주세요.\n오시는 시간을 미리 남겨 주시면 기쁘게 맞이하겠습니다.';

export function initPopup(api, initialStatus, key) {
  let status = initialStatus;
  let saved = load('rsvp');
  let form = startForm(saved);
  let sending = false;

  // 뼈대
  const overlay = el('div', { class: 'rsvp-overlay', hidden: '' });
  const sheet = el('div', { class: 'rsvp-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rsvp-title' });
  const close = el('button', { class: 'rsvp-close', type: 'button', 'aria-label': '닫기' }, '×');
  const sub = el('p', { class: 'rsvp-sub' });
  const title = el('h2', { class: 'rsvp-title', id: 'rsvp-title' }, '참석 여부');
  const fieldsBox = el('div', { class: 'rsvp-fields' });
  const message = el('p', { class: 'rsvp-message', role: 'alert' });
  const submit = el('button', { class: 'rsvp-submit', type: 'button' }, SUBMIT_LABEL);
  // 안내와 칸만 스크롤하고, 제목·닫기와 보내기 버튼은 늘 제자리에 둔다.
  const scroll = el('div', { class: 'rsvp-scroll' });
  scroll.append(sub, fieldsBox);
  const foot = el('div', { class: 'rsvp-foot' });
  foot.append(message, submit);
  sheet.append(title, close, scroll, foot);
  // 아래에 칸이 더 남아 있으면 화살표로 알린다.
  const showMore = () => foot.classList.toggle('more', scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 8);
  scroll.addEventListener('scroll', showMore, { passive: true });
  new ResizeObserver(showMore).observe(scroll);
  new ResizeObserver(showMore).observe(fieldsBox);
  overlay.append(sheet);

  const fab = el('button', { class: 'rsvp-fab', type: 'button' }, '참석 여부 등록');
  document.body.append(overlay, fab);

  // 작은 부품
  function toggleGroup(name, options, current, onPick) {
    const g = el('div', { class: 'rsvp-toggle', role: 'radiogroup', 'aria-label': name });
    for (const [value, label] of options) {
      const b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(current === value) }, label);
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
    input.addEventListener('input', () => { form[field] = input.value; });
    return input;
  }

  // 그리기: 측 → 참석 → (입장 시각) → 성함 → 전화번호 → 식사 → 인원
  function render() {
    const choices = popupChoices(status, saved?.attend);
    if (form.attend && !choices.includes(form.attend)) form.attend = null;
    sub.textContent = status.wave === 1 && status.performanceOpen ? SUB_WAVE1 : SUB_WAVE2;

    fieldsBox.replaceChildren();
    const side = toggleGroup('측', [['bride', '신부측'], ['groom', '신랑측']], form.side, (v) => { form.side = v; render(); });
    side.classList.add('rsvp-side');
    fieldsBox.append(side);

    const attend = toggleGroup('참석', choices.map((c) => [c, ATTEND_LABEL[c]]), form.attend, (v) => { form.attend = v; message.textContent = ''; render(); });
    fieldsBox.append(row('참석', attend, SUB_LABEL[form.attend]));

    submit.hidden = !form.attend;
    if (!form.attend) return;
    const fields = fieldsFor(form.attend);

    if (fields.includes('entryTime')) {
      fieldsBox.append(row('입장 시각', toggleGroup('입장 시각', [['16:00', '4:00'], ['16:30', '4:30'], ['17:00', '5:00']], form.entryTime, (v) => { form.entryTime = v; render(); }), '식사는 6시까지예요. 5시까지 와 주시면 여유로워요'));
    }
    fieldsBox.append(row('성함', textInput('name', { type: 'text', maxlength: '30', autocomplete: 'off' })));
    if (fields.includes('phone')) {
      fieldsBox.append(row('전화번호', textInput('phone', { type: 'tel', inputmode: 'tel', maxlength: '15', autocomplete: 'tel', placeholder: '선택' })));
    }
    if (fields.includes('meal')) {
      fieldsBox.append(row('식사', toggleGroup('식사', [[true, '예정'], [false, '미예정']], form.meal, (v) => { form.meal = v; render(); })));
    }
    if (fields.includes('count')) {
      const box = el('div', { class: 'rsvp-count' });
      box.append(textInput('count', { type: 'text', inputmode: 'numeric', maxlength: '2', 'aria-label': '본인 포함 총 인원' }), el('span', {}, '명'));
      fieldsBox.append(row('본인 포함 총', box, '아기는 따로 자리가 필요할 때만 함께 세어 주세요'));
    }
  }

  // 열고 닫기
  function update(s) {
    if (!s.ok || sending) return;
    status = s;
    if (!overlay.hidden) render();
  }
  function open(refresh = true) {
    message.textContent = '';
    render();
    overlay.hidden = false;
    scroll.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    // 그사이 공연 자리가 찼을 수 있어 상태를 다시 받아 온다.
    if (refresh) api.status(key).then(update);
  }
  let markClosed;
  const closed = new Promise((resolve) => { markClosed = resolve; }); // 팝업이 화면에서 처음 비켜난 때
  function hide() {
    markClosed();
    overlay.hidden = true;
    document.body.style.overflow = '';
  }

  close.addEventListener('click', hide);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !overlay.hidden) hide(); });
  fab.addEventListener('click', () => open());

  submit.addEventListener('click', async () => {
    if (sending) return;
    const missing = missingField(form);
    if (missing) { message.textContent = reasonMessage('invalid', status.wave, missing); return; }

    sending = true;
    submit.disabled = true;
    submit.textContent = '보내는 중…';
    message.textContent = '';
    const res = await api.submitRsvp(toPayload(form, respondentId(), key));
    sending = false;
    submit.disabled = false;
    submit.textContent = SUBMIT_LABEL;

    if (res.ok) {
      const keep = { ...form, count: form.count === '' ? '' : Number(form.count) };
      localStorage.setItem('rsvp', JSON.stringify(keep));
      saved = keep;
      message.textContent = '고맙습니다. 잘 받았어요.';
      submit.hidden = true;
      setTimeout(hide, 1500);
      return;
    }
    if (res.reason === 'full' || res.reason === 'closed') {
      status = { ...status, performanceOpen: false };
      if (saved?.attend === 'performance') {
        // 이미 잡아 둔 공연 자리는 그대로다. 인원만 지난번 값으로 돌려 둔다.
        form.attend = 'performance';
        form.count = saved.count;
      } else {
        form.attend = null;
      }
      render();
    }
    message.textContent = reasonMessage(res.reason, status.wave, res.field, saved);
  });

  if (!saved) open(false);
  else markClosed();
  return { update, closed };
}
