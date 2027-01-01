'use strict';
(() => {
  const sky = document.querySelector('.atmosphere');
  const root = document.documentElement;
  const viewer = document.getElementById('viewer');
  if (!sky || !sky.animate) return;

  // Only the gaps between elements are sky. Never emit from the title,
  // copy, interactive controls, project previews or their descendants.
  const openAir = 'body,main,main>section,.scene,.intro,.landing,.section-title,.exhibit,.photos,.play-layout,.contact';
  const allowed = e =>
    e.pointerType !== 'touch' && !e.buttons && !viewer?.open && !document.hidden &&
    root.classList.contains('motion-ok') && e.target.matches?.(openAir);

  // Keep the entire trail in the sky's stacking context below the reading
  // layer. Reuse a handful of tiny dots instead of a full-screen canvas.
  const dots = [];
  const step = 14, limit = 8;
  let last = null, tip = null, gap = step, index = 0, active = false;
  function dot(x, y, dx, dy, lifetime, age = 0) {
    const slot = index++ % limit;
    let node = dots[slot]?.node;
    if (!node) {
      node = document.createElement('i');
      dots[slot] = {node, fx:null};
      node.setAttribute('aria-hidden','true');
      node.style.cssText = 'position:absolute;top:0;left:0;width:4px;height:4px;border-radius:50%;opacity:0;pointer-events:none';
      node.style.background = slot % 3 ? '#386f98' : '#fff';
      sky.append(node);
    }
    const place = (x, y, scale) => 'translate3d('+(x-2)+'px,'+(y-2)+'px,0) scale('+scale+')';
    dots[slot].fx?.cancel();
    active = true;
    dots[slot].fx = node.animate([
      { transform:place(x, y, .7 + Math.random()*.3), opacity:slot % 3 ? .34 : .52 },
      { transform:place(x + dx, y + dy, .24), opacity:0 }
    ], { duration:lifetime, delay:-age, easing:'ease-out' });
  }
  function stop() {
    last = tip = null;
    gap = step;
    if (!active) return;
    for (const point of dots) {
      point.fx?.cancel();
      point.fx = null;
    }
    active = false;
  }

  document.addEventListener('pointermove', e => {
    if (!allowed(e)) return stop();
    const x = e.clientX, y = e.clientY, time = performance.now();
    const prev = last;
    last = {x, y, time};
    if (!prev) { tip = last; return; }
    const dx = x - prev.x, dy = y - prev.y;
    const d = Math.hypot(dx, dy);
    if (time - prev.time > 140 || d > 160) {
      gap = step;
      tip = last;
      return;
    }
    // Sample by distance, leave the pointer tip clear, and taper the tail
    // even when a fast pass delivers several samples in one event.
    for (; gap <= d; gap += step) {
      const u = gap / d;
      const offset = (Math.random() - .5) * 6;
      const drift = (Math.random() - .5) * 13;
      dot(tip.x - dy*offset/d, tip.y + dx*offset/d,
          -dy*drift/d, dx*drift/d - 6, 320, (d-gap)*1.6);
      tip = {x:prev.x + dx*u, y:prev.y + dy*u};
    }
    gap -= d;
  }, {passive:true});

  document.addEventListener('click', e => {
    if (!e.detail || !allowed(e)) return;
    stop();
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI/2 + .5;
      const x = Math.cos(angle), y = Math.sin(angle);
      dot(e.clientX + x*6, e.clientY + y*6, x*14, y*14, 260);
    }
  }, {passive:true});

  document.addEventListener('pointerleave', stop);
  document.addEventListener('visibilitychange', stop);
  for (const type of ['blur','pagehide','motionchange','scroll','resize']) {
    addEventListener(type, stop, {passive:true});
  }
})();
