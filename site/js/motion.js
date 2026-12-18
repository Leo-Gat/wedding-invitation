// 인사말이 화면에 들어올 때 아래에서 살며시 떠오른다(한 번만).
// <html class="motion">은 index.html 머리에서 미리 붙인다(깜빡임 방지). 없으면 아무것도 하지 않는다.
export function initReveal() {
  if (!document.documentElement.classList.contains('motion')) return;
  window.revealReady = true; // index.html의 안전장치에 '잘 떴다'고 알린다
  const target = document.querySelector('.greeting .body');
  if (!target) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    target.style.transitionDelay = '300ms';
    target.classList.add('in');
    io.disconnect();
  }, { rootMargin: '0px 0px -8% 0px' });
  io.observe(target);
}
