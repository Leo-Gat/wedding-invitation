// 배경 음악: 휴대폰은 소리 자동 재생을 막으므로, 오른쪽 위 레코드판 버튼을 눌러야 켜진다. 다시 누르면 멈춘다.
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

export function initMusic(src = 'audio/bgm.mp3') {
  const audio = new Audio();
  audio.src = src;
  audio.loop = true;
  audio.preload = 'none';
  audio.volume = 0.6;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'music-btn';
  btn.innerHTML = RECORD;
  const show = (playing) => {
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-label', playing ? t('배경 음악 끄기', 'Turn music off') : t('배경 음악 켜기', 'Turn music on'));
    btn.setAttribute('aria-pressed', String(playing));
  };
  show(false);
  btn.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => show(false));
    else audio.pause();
  });
  audio.addEventListener('play', () => show(true));
  audio.addEventListener('pause', () => show(false));
  onLangChange(() => show(!audio.paused));
  document.body.append(btn);
  return { audio, btn };
}
