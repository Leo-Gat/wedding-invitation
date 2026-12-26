// 배경 음악: 켜진 채로 시작한다. 레코드판은 처음부터 돌고 노래는 3초 뒤에 나온다. 오른쪽 위 레코드판 버튼으로 끄고 켠다.
// 휴대폰은 손님이 화면을 누르기 전의 소리를 막으므로, 막히면 첫 터치에 노래가 나온다.
// 곡: Sonican "Optimistic Piano and Whistle" (Pixabay, Pixabay Content License). README 참고.
// 버튼은 검은 레코드판 모양이고, 음악이 나오는 동안 돌아간다(style.css .music-btn).
import { t, onLangChange } from './i18n.js';

const RECORD = `<svg class="record" viewBox="0 0 44 44" aria-hidden="true">
  <circle class="record-disc" cx="22" cy="22" r="22"/>
  <path class="record-shine" d="M22 22L7.3 7.3A20.8 20.8 0 0 1 14.9 2.5ZM22 22L36.7 36.7A20.8 20.8 0 0 1 29.1 41.5Z"/>
  <circle class="record-groove" cx="22" cy="22" r="19"/>
  <circle class="record-groove" cx="22" cy="22" r="16"/>
  <circle class="record-groove" cx="22" cy="22" r="13"/>
  <circle class="record-label" cx="22" cy="22" r="8.4"/>
  <path class="record-print" d="M18.6 17.6H25.4M19.6 26.6H24.4"/>
  <circle class="record-hole" cx="22" cy="22" r="1.7"/>
</svg>`;

const START_DELAY = 3000;

// 켜짐(on)과 실제로 소리가 나는지는 따로 본다. 화면(document)을 몰라서 시험할 수 있다.
export function createPlayer(audio, { onChange = () => {}, later = (fn) => setTimeout(fn, START_DELAY) } = {}) {
  let on = false;
  let due = false;  // 3초가 지나 소리를 내도 되는지
  let left = false; // 다른 앱이나 탭으로 나가 있는지
  const audible = () => !audio.paused && !audio.muted;

  function set(value) {
    on = value;
    onChange(on);
  }
  // 막히면 조용히 기다린다. 다음 터치에서 gesture()가 다시 부른다.
  function sound() {
    if (!on || !due || left) return;
    if (audio.muted) { // 3초 전 터치로 소리 없이 틀어 둔 곡을 처음부터
      audio.currentTime = 0;
      audio.muted = false;
    }
    if (audio.paused) audio.play().catch(() => {});
  }

  return {
    get on() { return on; },
    start() {
      set(true);
      later(() => { due = true; sound(); });
    },
    // 손님의 첫 터치. 3초 전이면 소리 없이 틀어 두어, 3초에 소리를 낼 허락을 받아 둔다.
    gesture() {
      if (!on || left || audible()) return;
      if (due) { sound(); return; }
      if (!audio.paused) return;
      audio.muted = true;
      audio.play().catch(() => { audio.muted = false; });
    },
    toggle() {
      if (on && !(due && !audible())) { // 돌고 있지만 소리가 막혀 있던 때는 끄지 않고 켠다
        set(false);
        audio.pause();
        return;
      }
      due = true;
      set(true);
      sound();
    },
    // 다른 앱으로 나가면 멈추고, 돌아오면 이어서 튼다.
    away(value) {
      left = value;
      if (left) audio.pause();
      else sound();
    },
    // 이어폰을 빼거나 전화가 와서 기기가 멈춘 경우
    stopped() {
      if (on && !left && due) set(false);
    },
  };
}

export function initMusic(src = 'audio/bgm.mp3') {
  const audio = new Audio();
  audio.src = src;
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0.6;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'music-btn';
  btn.innerHTML = RECORD;
  const show = (on) => {
    btn.classList.toggle('playing', on);
    btn.setAttribute('aria-label', on ? t('배경 음악 끄기', 'Turn music off') : t('배경 음악 켜기', 'Turn music on'));
    btn.setAttribute('aria-pressed', String(on));
  };
  const player = createPlayer(audio, { onChange: show });
  btn.addEventListener('click', () => player.toggle());
  audio.addEventListener('pause', () => { if (audio.paused) player.stopped(); });
  document.addEventListener('visibilitychange', () => player.away(document.hidden));
  for (const type of ['touchend', 'pointerup', 'click', 'keydown']) {
    document.addEventListener(type, (e) => { if (!btn.contains(e.target)) player.gesture(); }, { capture: true, passive: true });
  }
  onLangChange(() => show(player.on));
  document.body.append(btn);
  if (document.hidden) player.away(true);
  player.start();
  return { audio, btn };
}
