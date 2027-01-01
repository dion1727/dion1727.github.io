'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const nav = $('.topbar'), menu = $('#menu'), motion = $('#motion-switch');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled;
  let stored;
  try { stored = localStorage.getItem('dion-motion-enabled') } catch {}
  const toggle = on => {
    enabled = on;
    root.classList.toggle('motion-off',!on);
    root.classList.toggle('motion-ok',on);
    motion.setAttribute('aria-pressed',String(on));
    $('.motion-label').textContent = on?'Motion on':'Motion off';
    motion.title = on?'Turn motion off':'Turn motion on';
    if(!on) document.getAnimations().filter(a=>a.id==='skybound').forEach(a=>a.cancel());
    window.dispatchEvent(new CustomEvent('motionchange',{detail:{enabled:on}}));
  };
  toggle(!reduce.matches && stored!=='off');
  reduce.addEventListener('change',e=>toggle(!e.matches && stored!=='off'));
  motion.addEventListener('click',()=>{
    toggle(!enabled);
    stored=enabled?'on':'off';
    try { localStorage.setItem('dion-motion-enabled',stored) } catch {}
  });
  function animate(el,frames,duration=460,delay=0) {
    if(enabled && el.animate) return el.animate(frames,{id:'skybound',duration,delay,easing:'cubic-bezier(.2,.76,.24,1)',fill:'backwards'});
  }

  function setMenu(open) {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    if(open) animate($('#nav'),[{transform:'scale(.96) translateY(-8px)',opacity:0},{transform:'none',opacity:1}],220);
  }
  menu.addEventListener('click',()=>setMenu(!nav.classList.contains('open')));
  document.addEventListener('click',e=>{
    if(!menu.contains(e.target) && nav.classList.contains('open')) setMenu(false);
  });
  nav.addEventListener('focusout',e=>{ if (e.relatedTarget && !nav.contains(e.relatedTarget)) setMenu(false) });
  menu.addEventListener('keydown',e=>{
    if(e.key==='Tab'&&!e.shiftKey&&nav.classList.contains('open')) {
      e.preventDefault(); $('#nav a').focus();
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(nav.classList.contains('open')) { setMenu(false); menu.focus() }
    }
  });
  matchMedia('(max-width:900px)').addEventListener('change',()=>setMenu(false));
  $('#year').textContent = new Date().getFullYear();
  const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta', hour:'2-digit',minute:'2-digit'});
  const setTime = () => $('#clock').textContent = clock.format(new Date())+' WIB';
  setTime();
  setInterval(setTime,15000);

  const planes=all('.flight'), hero=$('.hero');
  hero.addEventListener('pointermove',e=>{
    if(!enabled||e.pointerType==='touch')return;
    planes.forEach((el,i)=>{
      const k=i===0?20:-14;
      el.style.setProperty('--dx',k*(e.clientX/innerWidth-.5)+'px');
      el.style.setProperty('--dy',k*(e.clientY/innerHeight-.5)+'px');
    });
  },{passive:true});
  // Reflect the cursor along the edge, without tracking across the entire page.
  for(const el of all('.glass')) {
    const tilt=el.matches('.project,.photo');
    el.addEventListener('pointermove',e=>{
      if(!enabled||e.pointerType==='touch')return;
      const b=el.getBoundingClientRect(), x=e.clientX-b.left,y=e.clientY-b.top;
      el.style.setProperty('--spot-x',x+'px');
      el.style.setProperty('--spot-y',y+'px');
      if(tilt){
        el.style.setProperty('--rx',((.5-y/b.height)*6)+'deg');
        el.style.setProperty('--ry',((x/b.width-.5)*7)+'deg');
      }
    },{passive:true});
    el.addEventListener('pointerleave',()=>{
      for(const k of ['--spot-x','--spot-y','--rx','--ry'])el.style.removeProperty(k);
    });
  }

  const cards=all('.project'), photos=all('.photo'), list=all('.project-list button');
  const rail=$('#project-rail'), dialog=$('#viewer'), full=$('#full');
  const gif=$('[data-animation]'), still=gif.getAttribute('src');
  let active=0, viewing=[], index=0, inWork=false;
  function updateGIF() {
    const run=enabled && !document.hidden && !dialog.open && inWork && active===0;
    const url=run?gif.dataset.animation:still;
    if(gif.getAttribute('src')!==url)gif.src=url;
  }
  new IntersectionObserver(([entry])=>{inWork=entry.isIntersecting;updateGIF()}).observe(rail);
  addEventListener('motionchange',updateGIF);
  document.addEventListener('visibilitychange',updateGIF);

  function choose(n,dir=Math.sign(n-active)){
    const next=(n+cards.length)%cards.length;
    if(next===active)return;
    const old=cards[active],card=cards[next];
    const keepFocus=old.contains(document.activeElement);
    old.hidden=true; old.inert=true;
    old.style.removeProperty('--rx');old.style.removeProperty('--ry');
    old.getAnimations().forEach(a=>a.cancel());
    list[active].setAttribute('aria-pressed','false');
    card.hidden=false; card.inert=false;
    list[next].setAttribute('aria-pressed','true');
    active=next;
    if(keepFocus) card.querySelector('.preview').focus({preventScroll:true});
    rail.dispatchEvent(new CustomEvent('projectchange',{detail:{index:next,direction:dir}}));
    const caption=rail.hasAttribute('data-liquid')?card.querySelector('.project-meta'):card;
    animate(caption,[{transform:'translateY(5px)',opacity:.45},{transform:'none',opacity:1}],300);
    $('#work-counter').textContent=String(active+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
    updateGIF();
  }
  rail.addEventListener('projectselect',e=>choose(e.detail.index,e.detail.direction));
  list.forEach((button,i)=>button.addEventListener('click',()=>choose(i)));
  $('#work-next').addEventListener('click',()=>choose(active+1));
  $('#work-prev').addEventListener('click',()=>choose(active-1));
  $('#work').addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey){
      e.preventDefault();
      choose(active+(e.key==='ArrowRight'?1:-1));
      if(list.includes(e.target))list[active].focus({preventScroll:true});
    }
  });
  function swipe(el,callback) {
    let start=null;
    el.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||(rail.contains(el)&&rail.hasAttribute('data-liquid')))return;
      start={x:e.clientX,y:e.clientY};
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointercancel',()=>start=null);
    el.addEventListener('pointerup',e=>{
      if(!start)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      if(Math.abs(dx)<36 || Math.abs(dx)<Math.abs(dy)*1.5)return;
      const block=event=>{event.preventDefault();event.stopImmediatePropagation()};
      document.addEventListener('click',block,{capture:true,once:true});
      setTimeout(()=>document.removeEventListener('click',block,true),80);
      callback(dx>0?-1:1);
    });
  }
  all('.preview').forEach(el=>swipe(el,dir=>choose(active+dir)));
  function display(n) {
    index=(n+viewing.length)%viewing.length;
    const item=viewing[index],image=item.querySelector('img');
    full.src=(enabled && image.dataset.animation)||image.getAttribute('src').replace('assets/sela-atlas.gif',still);
    full.alt=image.alt;
    $('#caption').textContent=item.dataset.title+' · '+(index+1)+' / '+viewing.length;
    animate(full,[{opacity:.55,transform:'scale(.97)'},{opacity:1,transform:'none'}],245);
  }
  for(const set of [cards,photos]) set.forEach((el,i)=>{
    (set===photos?el:el.querySelector('.preview')).addEventListener('click',()=>{
      viewing=set;
      dialog.showModal();
      updateGIF();
      display(i);
    });
  });
  dialog.querySelector('.prev').addEventListener('click',()=>display(index-1));
  dialog.querySelector('.next').addEventListener('click',()=>display(index+1));
  dialog.querySelector('.close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();display(index+(e.key==='ArrowLeft'?-1:1));
    }
  });
  dialog.addEventListener('close',()=>{
    full.removeAttribute('src');
    updateGIF();
  });
  swipe(full,d=>display(index+d));
  full.draggable=false;
})();
