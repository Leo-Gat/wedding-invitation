// 참석 팝업. 하객이 쓴 값은 모두 textContent·value로만 다룬다.
import { ATTEND_LABEL, popupChoices, fieldsFor, toPayload, reasonMessage, nextMealCount, missingField } from './rules.js';

const SUB_LABEL = {
  performance: '오후 2시 · 지하 1층 공연장',
  exhibition: '오후 4시 ~ 6시 · 3층 라운지',
  absent: '',
};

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

function blankForm() {
  return { attend: null, side: null, name: '', phone: '', count: 1, meal: null, mealCount: 1, mealTouched: false, entryTime: null };
}

export function initPopup(api, initialStatus, key) {
  let status = initialStatus;
  let saved = load('rsvp');
  let form = saved ? { ...blankForm(), ...saved } : blankForm();
  let sending = false;

  // 뼈대
  const overlay = el('div', { class: 'rsvp-overlay', hidden: '' });
  const sheet = el('div', { class: 'rsvp-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rsvp-title' });
  const close = el('button', { class: 'rsvp-close', type: 'button', 'aria-label': '닫기' }, '×');
  const head = el('div', { class: 'rsvp-head' });
  head.append(
    el('p', { class: 'rsvp-names' }, '김의신 · 이현민'),
    el('p', { class: 'rsvp-date' }, '2027. 4. 24 (토)'),
    el('h2', { class: 'rsvp-title', id: 'rsvp-title' }, '어떻게 함께해 주시겠어요?'),
  );
  const choicesBox = el('div', { class: 'rsvp-choices' });
  const deadline = el('p', { class: 'rsvp-deadline' }, '2월 24일까지 알려 주세요');
  const fieldsBox = el('div', { class: 'rsvp-fields' });
  const message = el('p', { class: 'rsvp-message', role: 'alert' });
  const submit = el('button', { class: 'rsvp-submit', type: 'button' }, '알려 드리기');
  sheet.append(close, head, choicesBox, deadline, fieldsBox, message, submit);
  overlay.append(sheet);

  const fab = el('button', { class: 'rsvp-fab', type: 'button' }, '참석 여부 다시 알려 주기');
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

  function stepper(value, min, max, onChange, label) {
    const box = el('div', { class: 'rsvp-stepper', 'aria-label': label });
    const minus = el('button', { type: 'button', 'aria-label': `${label} 줄이기` }, '−');
    const out = el('span', { 'aria-live': 'polite' }, `${value}명`);
    const plus = el('button', { type: 'button', 'aria-label': `${label} 늘리기` }, '+');
    minus.disabled = value <= min;
    plus.disabled = value >= max;
    minus.addEventListener('click', () => onChange(value - 1));
    plus.addEventListener('click', () => onChange(value + 1));
    box.append(minus, out, plus);
    return box;
  }

  function row(label, control, help) {
    const r = el('div', { class: 'rsvp-row' });
    r.append(el('p', { class: 'rsvp-label' }, label), control);
    if (help) r.append(el('p', { class: 'rsvp-help' }, help));
    return r;
  }

  function textInput(field, attrs) {
    const input = el('input', { class: 'rsvp-input', ...attrs });
    input.value = form[field] || '';
    input.addEventListener('input', () => { form[field] = input.value; });
    return input;
  }

  // 그리기
  function render() {
    const choices = popupChoices(status, saved?.attend);
    if (form.attend && !choices.includes(form.attend)) form.attend = null;

    choicesBox.replaceChildren();
    for (const c of choices) {
      const b = el('button', { type: 'button', class: `rsvp-choice ${c}`, 'aria-pressed': String(form.attend === c) });
      b.append(el('span', { class: 'main' }, ATTEND_LABEL[c]));
      if (SUB_LABEL[c]) b.append(el('span', { class: 'sub' }, SUB_LABEL[c]));
      if (form.attend === c) b.classList.add('on');
      b.addEventListener('click', () => { form.attend = c; message.textContent = ''; render(); });
      choicesBox.append(b);
    }
    deadline.hidden = !(status.wave === 1 && status.performanceOpen);

    fieldsBox.replaceChildren();
    submit.hidden = !form.attend;
    if (!form.attend) return;
    const fields = fieldsFor(form.attend);

    fieldsBox.append(row('어느 쪽 손님이세요?', toggleGroup('측', [['groom', '신랑측'], ['bride', '신부측']], form.side, (v) => { form.side = v; render(); })));
    fieldsBox.append(row('성함', textInput('name', { type: 'text', maxlength: '30', autocomplete: 'name', placeholder: '성함' })));

    if (fields.includes('count')) {
      fieldsBox.append(row('본인 포함 인원', stepper(form.count, 1, 10, (n) => {
        form.mealCount = nextMealCount(form, n);
        form.count = n;
        render();
      }, '인원'), '무릎에 앉는 아기는 빼고 세어 주세요'));
    }
    if (fields.includes('entryTime')) {
      fieldsBox.append(row('입장 시각', toggleGroup('입장 시각', [['16:00', '4:00'], ['16:30', '4:30'], ['17:00', '5:00']], form.entryTime, (v) => { form.entryTime = v; render(); }), '5시 30분 전에 오셔야 식사하실 수 있어요'));
    }
    if (fields.includes('meal')) {
      fieldsBox.append(row('식사하세요?', toggleGroup('식사', [[true, '하심'], [false, '안 하심']], form.meal, (v) => { form.meal = v; render(); })));
      if (form.meal === true) {
        form.mealCount = Math.min(form.mealCount, form.count);
        fieldsBox.append(row('식사 인원', stepper(form.mealCount, 1, form.count, (n) => {
          form.mealCount = n;
          form.mealTouched = true;
          render();
        }, '식사 인원'), '무릎에 앉는 아기는 빼고 세어 주세요'));
      }
    }
    if (fields.includes('phone')) {
      fieldsBox.append(row('전화번호 (선택)', textInput('phone', { type: 'tel', inputmode: 'tel', maxlength: '15', autocomplete: 'tel', placeholder: '같은 이름이 있을 때 구별용' })));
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
    document.body.style.overflow = 'hidden';
    // 그사이 공연 자리가 찼을 수 있어 상태를 다시 받아 온다.
    if (refresh) api.status(key).then(update);
  }
  function hide() {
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
    submit.textContent = '알려 드리기';

    if (res.ok) {
      const { mealTouched, ...keep } = form;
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
        form.mealCount = Math.min(form.mealCount, form.count);
      } else {
        form.attend = null;
      }
      render();
    }
    message.textContent = reasonMessage(res.reason, status.wave, res.field, saved);
  });

  if (!saved) open(false);
  return { update };
}
