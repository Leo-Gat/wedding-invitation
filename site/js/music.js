// 배경 음악: 휴대폰은 소리 자동 재생을 막으므로, 오른쪽 위 CD 버튼을 눌러야 켜진다. 다시 누르면 멈춘다.
// 곡: Sonican "Optimistic Piano and Whistle" (Pixabay, Pixabay Content License). README 참고.
// 버튼은 CD 모양이고, 음악이 나오는 동안 돌아간다(style.css .music-btn).
const CD = `<svg class="cd" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="cd-disc" cx="20" cy="20" r="19"/>
  <path class="cd-shine" d="M20 20L8.5 4.9A19 19 0 0 1 18.3 1.1ZM20 20L31.5 35.1A19 19 0 0 1 21.7 38.9Z"/>
  <circle class="cd-groove" cx="20" cy="20" r="15.5"/>
  <circle class="cd-groove" cx="20" cy="20" r="12"/>
  <circle class="cd-label" cx="20" cy="20" r="7.5"/>
  <circle class="cd-hole" cx="20" cy="20" r="2.4"/>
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
  btn.innerHTML = CD;
  const show = (playing) => {
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-label', playing ? '배경 음악 끄기' : '배경 음악 켜기');
    btn.setAttribute('aria-pressed', String(playing));
  };
  show(false);
  btn.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => show(false));
    else audio.pause();
  });
  audio.addEventListener('play', () => show(true));
  audio.addEventListener('pause', () => show(false));
  document.body.append(btn);
  return { audio, btn };
}
