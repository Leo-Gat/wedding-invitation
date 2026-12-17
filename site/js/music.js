// 배경 음악: 휴대폰은 소리 자동 재생을 막으므로, 오른쪽 위 ♪ 버튼을 눌러야 켜진다. 다시 누르면 멈춘다.
// 곡: Sonican "Optimistic Piano and Whistle" (Pixabay, Pixabay Content License). README 참고.
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>';

export function initMusic(src = 'audio/bgm.mp3') {
  const audio = new Audio();
  audio.src = src;
  audio.loop = true;
  audio.preload = 'none';
  audio.volume = 0.6;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'music-btn';
  btn.innerHTML = NOTE;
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
