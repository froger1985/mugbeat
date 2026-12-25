// iPhoneのSafariで、ダブルタップやピンチで画面が拡大されないようにする。
// もし拡大されてしまっても、自動で元の大きさに戻す。
(() => {
  'use strict';
  // ピンチで拡大しない
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev =>
    document.addEventListener(ev, e => e.preventDefault(), { passive: false }));

  // ダブルタップで拡大しない。2回目のタップは自分でクリックを送る（ボタンの反応は残す）。
  // 棚をすばやくはじいたときなど、指が動いたものはタップに数えない
  const slides = el => {      // その場所は、指で動く棚か
    for (; el && el !== document.body; el = el.parentElement) { const s = getComputedStyle(el); if (/auto|scroll/.test(s.overflowX + s.overflowY) && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)) return true; }
    return false;
  };
  let last = 0, x0 = 0, y0 = 0, moved = false;
  document.addEventListener('touchstart', e => { const t = e.changedTouches[0]; x0 = t.clientX; y0 = t.clientY; moved = false; }, { passive: true });
  document.addEventListener('touchmove', e => { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - x0, t.clientY - y0) > 10) moved = true; }, { passive: true });
  document.addEventListener('touchend', e => {
    const now = Date.now(), again = now - last < 350 && e.changedTouches.length === 1;
    last = moved && slides(e.target) ? 0 : now;      // 棚が動いている間に触ったら、止めるだけ（選ばない）
    if (!again || moved || !e.cancelable) return;
    e.preventDefault();
    const el = e.target.closest('button, a, select, input, label, .scrub');
    if (el && !el.disabled) el.click();
  }, { passive: false });
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

  // それでも拡大されたら、元に戻す
  const meta = document.querySelector('meta[name=viewport]');
  const base = meta ? meta.getAttribute('content') : '';
  let fixing = false;
  function reset() {
    const vv = window.visualViewport;
    if (!meta || !vv || fixing || vv.scale <= 1.01) return;
    fixing = true;
    meta.setAttribute('content', base.replace(/maximum-scale=[^,]*/, 'maximum-scale=1.0001'));
    setTimeout(() => { meta.setAttribute('content', base); window.scrollTo(0, 0); fixing = false; }, 60);
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => setTimeout(reset, 150));
  }
})();
