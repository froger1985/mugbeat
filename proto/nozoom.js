// iPhoneのSafariで、ダブルタップやピンチで画面が拡大されないようにする。
// もし拡大されてしまっても、自動で元の大きさに戻す。
(() => {
  'use strict';
  // ピンチで拡大しない
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev =>
    document.addEventListener(ev, e => e.preventDefault(), { passive: false }));

  // ダブルタップで拡大しない。2回目のタップは自分でクリックを送る（ボタンの反応は残す）
  let last = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - last < 350 && e.changedTouches.length === 1) {
      e.preventDefault();
      const el = e.target.closest('button, a, select, input, label, .scrub');
      if (el && !el.disabled) el.click();
    }
    last = now;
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
