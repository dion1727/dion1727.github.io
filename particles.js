/*
 * Skybound lettering. Each path is a glyph on a 100-unit cap height.
 * The same curves supply the solid ink and the homes of the simulated dots.
 * All positions are in poster coordinates, independent of the display scale.
 */
(() => {
  'use strict';
  const canvas = document.querySelector('#letters');
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.Path2D || !window.DOMMatrix) return;
  const poster = canvas.parentElement;
  const root = document.documentElement;
  poster.disabled = root.classList.contains("motion-off");
  const ink = '#11284a', coral = '#fa5d46';
  const glyphs = {
    I: [28,'M0 0H28V100H0Z'],
    D: [92,'M0 0H40C73 0 92 19 92 50S73 100 40 100H0ZM28 24V76H40C55 76 63 67 63 50S55 24 40 24Z'],
    E: [77,'M0 0H76V23H28V38H72V61H28V77H77V100H0Z'],
    A: [104,'M0 100 36 0H69L105 100H75L69 81H35L29 100ZM41 60H63L52 26Z'],
    S: [87,'M84 31H57C56 24 51 20 42 20 34 20 30 23 30 28 30 34 36 35 54 39 75 44 87 51 87 69 87 90 69 101 44 101 17 101 1 89 0 67H28C29 76 35 80 45 80 53 80 59 77 59 72 59 66 52 64 36 61 15 56 3 50 3 31 3 11 20-1 43-1 68-1 83 9 84 31Z'],
    '.':[26,'M13 74A13.5 13.5 0 1 1 12.99 74Z'],
    B: [89,'M0 0H49C71 0 84 9 84 26 84 37 77 45 68 47 82 50 89 58 89 71 89 89 75 100 51 100H0ZM27 21V39H44Q56 39 56 30Q56 21 44 21ZM27 59V79H47Q60 79 60 69Q60 59 47 59Z'],
    U: [90,'M0 0H28V58Q28 77 45 77T62 58V0H90V59Q90 102 45 102T0 59Z'],
    L: [74,'M0 0H28V76H74V100H0Z'],
    T: [88,'M0 0H88V24H58V100H30V24H0Z'],
    O: [102,'M51-1C82-1 102 20 102 50S82 101 51 101 0 80 0 50 20-1 51-1ZM51 23C36 23 29 34 29 50S36 77 51 77 73 66 73 50 66 23 51 23Z'],
    M: [113,'M0 0H38L56.5 59 75 0H113V100H87V43L68 100H45L26 43V100H0Z'],
    V: [102,'M0 0H30L51 68 72 0H102L67 100H35Z']
  };
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  function line(text,row,width,slant=0) {
    const kern = {EA:4,AS:0,'S.':2,OV:-6,VE:5,'E.':3,LT:-9,TO:1};
    const letters = [];
    let x = 0;
    for (let i=0;i<text.length;i++) {
      const ch = text[i];
      if (ch===' ') { x+=24; continue; }
      const [advance,shape] = glyphs[ch];
      letters.push({shape,x});
      x+=advance + (kern[text.slice(i,i+2)] ?? 5);
    }
    const sx = width/(x-5);
    for (const {shape,x} of letters) {
      const m = new DOMMatrix([sx,0,slant,1,300-width/2+x*sx-50*slant,1+112*row]);
      paths[row].addPath(new Path2D(shape),m);
    }
  }
  line('IDEAS.',0,448);
  line('BUILT TO',1,598);
  line('MOVE.',2,452,-.13);

  const mask = document.createElement('canvas');
  mask.width=1200; mask.height=652;
  const source = mask.getContext('2d',{willReadFrequently:true});
  source.scale(2,2);
  paths.forEach(path=>source.fill(path,'evenodd'));
  const alpha = source.getImageData(0,0,1200,652).data;
  function contains(x,y) {
    if(x<0||x>=600||y<0||y>=326) return false;
    return alpha[(Math.floor(y*2)*1200+Math.floor(x*2))*4+3] > 120;
  }
  const dots=[], motes=[];
  // Seeded jitter keeps the lettering stable on resizes and motion changes.
  let seed = 1727;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  }
  const step = 3.25;
  for(let j=0; j*step*.89<326; ++j) {
    for(let i=0; i*step<600; ++i) {
      const x=(i+(j%2)*.5)*step+(random()-.5)*.58;
      const y=j*step*.89+(random()-.5)*.58;
      if(!contains(x,y)) continue;
      const row = Math.floor((y+5)/112);
      const a=random()*Math.PI*2;
      const speed=20+random()*90;
      const dot={x,y,row,u:0,v:0,vx:0,vy:0,dx:speed*Math.cos(a),dy:speed*Math.sin(a),
        r:1.19+random()*.46,phase:random()*6.28};
      dots.push(dot);
      if(row===1 && random()<.36) {
        const d=5+Math.pow(random(),2)*53;
        const mx=x+Math.cos(a)*d, my=y+Math.sin(a)*d;
        if(!contains(mx,my)) motes.push({x:mx,y:my,r:random()*1.05+.38,a});
      }
    }
  }
  const rect = { w:840, h:326*1.8, px:120, py:326*.4 };
  const plate = document.createElement('canvas');
  const baked = plate.getContext('2d');
  function spot(c,x,y,r) {
    c.moveTo(x+r,y);
    c.arc(x,y,r,0,Math.PI*2);
  }
  let off=root.classList.contains('motion-off');
  let visible=true, frame=0, last=0, activeUntil=0;
  let settle=0;
  let born=performance.now(), burst=null, wind=0, mouse=null, previousWind=0;
  const clamp=v=>Math.min(1,Math.max(0,v));
  function resize() {
    const scale=Math.min(2.25,Math.max(1,canvas.offsetWidth*Math.min(2,Math.max(devicePixelRatio,1.35))/rect.w));
    plate.width = canvas.width = Math.round(rect.w*scale);
    plate.height = canvas.height = Math.round(rect.h*scale);
    for (const c of [ctx,baked]) {
      c.setTransform(canvas.width/rect.w,0,0,canvas.height/rect.h,0,0);
      c.translate(rect.px,rect.py);
    }
    baked.fillStyle=ink;
    baked.fill(paths[0],'evenodd');
    baked.fillStyle=coral;
    baked.fill(paths[2],'evenodd');
    baked.beginPath();
    for(const d of dots) if(d.row===1) spot(baked,d.x,d.y,d.r);
    baked.fillStyle=ink;
    baked.fill();
    draw(performance.now(),true);
    poster.classList.add('painted');
    request();
  }
  function request(){
    if (!frame && visible && !off && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    frame=0;
    if (off||!visible||document.hidden) return;
    const busy=now < activeUntil || now-born<1150 || previousWind!==wind;
    if(!busy && wind>0)return;
    if (now-last>=(busy?10:50)) draw(now);
    request();
  }
  function draw(now,still=false) {
    const dt=Math.min(2.3,Math.max(.25,(now-last)/16.67));
    last=now;
    const t=now*.001;
    const intro=still?1:clamp((now-born)/960);
    const scatter=still?0:wind;
    const wave=still||!burst?2:(now-burst.time)/1200;
    const whole = wave<1 || scatter>0 || intro<1;
    if(wave>=1) burst=null;
    ctx.clearRect(-rect.px-1,-rect.py-1,rect.w+2,rect.h+2);
    const local=!still && (mouse||now<activeUntil);
    // Keep the unbroken words as vectors at rest. Erase only the part being
    // displaced, then paint its individual dots over the cutout.
    ctx.drawImage(plate,-rect.px,-rect.py,rect.w,rect.h);
    if (whole || local) {
      ctx.save();
      if(whole) {
        const fade = wave<1 ? Math.sin(Math.min(1,wave*2)*Math.PI*.5)*clamp((1-wave)*4) : 0;
        ctx.globalAlpha=Math.max(.001,1-Math.max(fade,clamp(scatter*4),clamp((1-intro)*3)));
        ctx.clearRect(-1,-1,602,328);
        ctx.drawImage(plate,-rect.px,-rect.py,rect.w,rect.h);
        ctx.globalAlpha=1-ctx.globalAlpha;
      } else {
        ctx.clearRect(-1,107,602,111);
        if(mouse) {
          const {x,y,r}=mouse;
          const cut=ctx.createRadialGradient(x,y,r*.44,x,y,r*1.12);
          cut.addColorStop(0,'#000'); cut.addColorStop(1,'#0000');
          ctx.globalCompositeOperation='destination-out';
          ctx.fillStyle=cut; ctx.fillRect(x-2*r,y-2*r,r*4,r*4);
          ctx.globalCompositeOperation='source-over';
        }
      }
      let color=-1;
      for(const d of dots) {
        if(color!==d.row) {
          if(color!==-1) ctx.fill();
          color=d.row; ctx.fillStyle=color===2?coral:ink;
          ctx.beginPath();
        }
        let impulse=0,fu=0,fv=0;
        if(mouse) {
          const x=d.x-mouse.x, y=d.y-mouse.y, rr=mouse.r;
          if(Math.abs(x)<rr && Math.abs(y)<rr) {
            const radius=Math.sqrt(x*x+y*y)+1;
            impulse=Math.max(0,1-radius/rr);
            const q=impulse*impulse*.72;
            fu=q*((x-.36*y)*48/radius+d.dx*.34);
            fv=q*((y+.36*x)*48/radius+d.dy*.34);
          }
        }
        // Damped spring and restoring force. The radius of the tap wave
        // depends on position, so a burst travels through the word.
        const decay=Math.pow(.735,dt);
        d.vx=(d.vx+(fu-d.u)*.112*dt)*decay;
        d.vy=(d.vy+(fv-d.v)*.112*dt)*decay;
        d.u+=d.vx*dt; d.v+=d.vy*dt;
        if(!whole && d.row!==1 && !impulse && Math.abs(d.u)+Math.abs(d.v)<.6)continue;
        const assemble=1-clamp(intro*1.43-d.x/600*.39);
        let drift=assemble*assemble*1.34+scatter*scatter*1.5;
        if(wave<1) {
          const delay=Math.hypot(d.x-burst.x,d.y-burst.y)/1950;
          const p=clamp((wave-delay)/(1-delay));
          drift+=Math.sin(p*Math.PI)*(1-p)*1.48;
        }
        const s=drift*(1+.25*Math.sin(d.phase+t*4));
        const u=d.u+d.dx*s+scatter*(d.y-155)*.42;
        const v=d.v+d.dy*s+scatter*47*Math.sin(d.x*.018+d.phase*.4);
        spot(ctx,d.x+u,d.y+v,d.r*(1-.39*Math.min(1,drift)));
      }
      ctx.fill(); ctx.restore();
    }
    if(!off && !still) {
      ctx.fillStyle=ink;
      for(let batch=0;batch<3;batch++){
        ctx.globalAlpha=(.14+.13*batch)*(1-scatter);
        ctx.beginPath();
        for(let k=batch;k<motes.length;k+=3){
          const d=motes[k],p=d.a+t*(.54+d.r*.27);
          const x=d.x+6*Math.sin(p*1.2),y=d.y+5*Math.cos(p);
          if(!contains(x,y)) spot(ctx,x,y,d.r*(.84+.16*Math.sin(p*3)));
        }
        ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    previousWind=wind;
  }
  function point(e) {
    const bounds=poster.getBoundingClientRect();
    return {x:(e.clientX-bounds.left)*600/bounds.width, y:(e.clientY-bounds.top)*326/bounds.height, r:bounds.width<520?52:40};
  }
  function move(e) {
    if(off || e.pointerType==='touch') return;
    mouse=point(e);
    clearTimeout(settle);
    settle=setTimeout(leave,480);
    activeUntil=performance.now()+850;
    request();
  }
  function leave() {
    clearTimeout(settle);
    mouse=null;
    activeUntil=performance.now()+720;
    request();
  }
  poster.addEventListener('pointermove',move,{passive:true});
  poster.addEventListener('pointerleave',leave);
  poster.addEventListener('pointercancel',leave);
  poster.addEventListener('click',e=>{
    if(off)return;
    leave();
    const center=e.detail ? point(e) : {x:300,y:163};
    burst={...center,time:performance.now()};
    // Send both gliders through the spray, then bank back into position.
    document.querySelectorAll('.plane img').forEach((plane,i)=>{
      const base=i?'scaleX(-1) rotate(5deg)':'rotate(-7deg)';
      const dir=i?-1:1;
      plane.getAnimations().forEach(a=>a.cancel());
      plane.animate([
        {transform:base,opacity:1},
        {transform:'translate('+dir*115+'%,-98%) rotate('+(dir*-24)+'deg) '+base, opacity:0, offset:.32},
        {transform:'translate('+dir*-175+'%,100%) rotate('+(dir*16)+'deg) '+base, opacity:0, offset:.38},
        {transform:'translate('+dir*-65+'%,46%) '+base, opacity:1, offset:.62},
        {transform:base, opacity:1}
      ],{duration:1650,id:'skybound',easing:'cubic-bezier(.35,.02,.12,1)'});
    });
    activeUntil=burst.time+1350;
    request();
  });
  poster.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()});
  function onScroll(){
    if (off)return;
    // Reserve the full disintegration for explicit navigation. A reader
    // can pause anywhere with every remaining line of the title intact.
    wind=0;
    mouse=null;
    request();
  }
  window.addEventListener('flightend',onScroll);
  window.addEventListener('flightwind',e=>{
    if(off)return;
    wind=e.detail; mouse=null;
    request();
  });
  window.addEventListener('scroll',()=>{
    if(!document.querySelector('main.transit'))onScroll();
  },{passive:true});
  window.addEventListener('motionchange',()=>{
    off=root.classList.contains('motion-off');
    poster.disabled=off;
    mouse=null; burst=null; wind=0;
    dots.forEach(d=>{d.u=d.v=d.vx=d.vy=0});
    if(off) draw(performance.now(),true);
    else { born=performance.now(); onScroll() }
  });
  document.addEventListener('visibilitychange',()=>{mouse=null;request()});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)onScroll();
  }).observe(poster);
  new ResizeObserver(resize).observe(poster);
  resize();
})();
