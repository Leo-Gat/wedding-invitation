// 스크롤하면 각 섹션의 내용이 아래에서 살며시 떠오른다(한 번만).
// <html class="motion">은 index.html 머리에서 미리 붙인다(깜빡임 방지). 없으면 아무것도 하지 않는다.
export function initReveal() {
  if (!document.documentElement.classList.contains('motion')) return;
  window.revealReady = true; // index.html의 안전장치에 '잘 떴다'고 알린다
  const targets = [...document.querySelectorAll('.page > section.section > *')];
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting)
      .sort((a, b) => targets.indexOf(a.target) - targets.indexOf(b.target))
      .forEach((e, i) => {
        // 한꺼번에 들어온 것들은 위에서부터 조금씩 늦게
        e.target.style.transitionDelay = `${Math.min(i, 3) * 120}ms`;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
  }, { rootMargin: '0px 0px -8% 0px' });
  targets.forEach((el) => io.observe(el));
}
