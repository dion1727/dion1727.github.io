'use strict';
/* Independent, physically-interactive sphere playground. No third-party code. */
(()=>{
  const canvas=document.getElementById('orbit-canvas');
  if(!canvas)return;
  const stage=canvas.parentElement;
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return;
  const gravityButton=document.getElementById('orbit-gravity');
  const addButton=document.getElementById('orbit-add');
  const resetButton=document.getElementById('orbit-reset');
  const quiet=()=>document.documentElement.classList.contains('motion-off');
  let W=450,H=300,pxRatio=1,gravity=false,drag=null,balls=[],raf=0,last=0,inView=false;
  const colors=['#ff765f','#369bd7','#153967','#fcaf79','#67cace','#ec796c','#667bbb','#3583b4'];
  let nextColor=0;
  const rnd=(min,max)=>min+Math.random()*(max-min);
  function create(x,y,r){
    if(balls.length>=19)balls.shift();
    const radius=r||rnd(18,Math.min(42,W/11));
    balls.push({x:Math.min(W-radius,Math.max(radius,x)),y:Math.min(H-radius,Math.max(radius,y)),r:radius,vx:rnd(-1.9,1.9),vy:rnd(-1.7,1.7),color:colors[nextColor++%colors.length]});
    request();
  }
  function reset(){
    balls=[];nextColor=0;drag=null;gravity=false;
    gravityButton.setAttribute('aria-pressed','false');
    gravityButton.textContent='Gravity off';
    const count=Math.min(9,Math.max(5,Math.floor(W/65)));
    for(let i=0;i<count;i++){
      const x=(i+.6)/count*W;
      const y=H*(.48+.25*Math.sin(i*2.1));
      create(x,y,Math.min(24+((i*13)%21),W/11,H/5));
    }
    draw();request();
  }
  function resize(){
    const oldW=W,oldH=H;
    W=Math.max(1,stage.clientWidth);H=Math.max(1,stage.clientHeight);
    if(W<64||H<64)return;
    pxRatio=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(W*pxRatio);canvas.height=Math.round(H*pxRatio);
    ctx.setTransform(pxRatio,0,0,pxRatio,0,0);
    if(balls.length){for(const b of balls){b.x=Math.max(b.r,Math.min(W-b.r,b.x*W/oldW));b.y=Math.max(b.r,Math.min(H-b.r,b.y*H/oldH));}}else reset();
    draw();
  }
  // Paint a reusable glass sphere once per tint, rather than recalculating
  // reflections for every particle on every frame.
  const sprites=new Map();
  function sphere(color){
    if(sprites.has(color))return sprites.get(color);
    const tile=document.createElement('canvas');
    tile.width=tile.height=260;
    const c=tile.getContext('2d');
    c.translate(130,130);
    const shadow=c.createRadialGradient(9,22,8,8,20,108);
    shadow.addColorStop(0,'#15325b64');
    shadow.addColorStop(1,'#15325b00');
    c.fillStyle=shadow;c.fillRect(-130,-130,260,260);
    const lens=c.createRadialGradient(-13,-15,2,0,0,86);
    lens.addColorStop(0,'#f8fdff38');
    lens.addColorStop(.4,color+'75');
    lens.addColorStop(.77,color+'d4');
    lens.addColorStop(.91,'#183858bc');
    lens.addColorStop(.98,color);
    lens.addColorStop(1,'#ffffffd9');
    c.fillStyle=lens;c.beginPath();c.arc(0,0,86,0,Math.PI*2);c.fill();
    c.strokeStyle='#ffffffb8';c.lineWidth=2;c.stroke();
    const rim=c.createLinearGradient(-55,-68,54,68);
    rim.addColorStop(0,'white');
    rim.addColorStop(.46,'#ffffff05');
    rim.addColorStop(1,'#ffffffcd');
    c.strokeStyle=rim;c.lineWidth=4;
    c.beginPath();c.arc(0,0,79,0,Math.PI*2);c.stroke();
    const glint=c.createLinearGradient(0,-78,0,-14);
    glint.addColorStop(0,'#fffffff0');glint.addColorStop(1,'#ffffff00');
    c.fillStyle=glint;c.beginPath();c.ellipse(-20,-43,48,28,-.48,0,Math.PI*2);c.fill();
    c.fillStyle='#ffffffcc';c.beginPath();c.ellipse(-50,-43,13,6,-.77,0,Math.PI*2);c.fill();
    c.fillStyle='#ffffff82';c.beginPath();c.ellipse(34,53,26,8,-.55,0,Math.PI*2);c.fill();
    sprites.set(color,tile);
    return tile;
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    for(const b of balls){
      const r=b.r*130/86;
      ctx.drawImage(sphere(b.color),b.x-r,b.y-r,r*2,r*2);
    }
  }
  function step(dt){
    const frame=Math.min(2.3,dt/16.667);
    for(const b of balls){
      if(drag?.ball===b)continue;
      if(gravity)b.vy+=.17*frame;
      else{b.vx+=Math.sin(performance.now()*.0004+b.r)*.004*frame;b.vy+=Math.cos(performance.now()*.0004+b.r)*.004*frame;}
      const resistance=(gravity?.996:.999)**frame;
      b.vx*=resistance;b.vy*=resistance;
      b.x+=b.vx*frame;b.y+=b.vy*frame;
      if(b.x<b.r){b.x=b.r;b.vx=Math.abs(b.vx)*.92;}
      if(b.x>W-b.r){b.x=W-b.r;b.vx=-Math.abs(b.vx)*.92;}
      if(b.y<b.r){b.y=b.r;b.vy=Math.abs(b.vy)*.92;}
      if(b.y>H-b.r){b.y=H-b.r;b.vy=-Math.abs(b.vy)*.87;b.vx*=.992;}
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy)||.001,min=a.r+b.r;
      if(dist>=min)continue;
      const nx=dx/dist,ny=dy/dist,overlap=min-dist;
      if(drag?.ball!==a){a.x-=nx*overlap*.5;a.y-=ny*overlap*.5;}
      if(drag?.ball!==b){b.x+=nx*overlap*.5;b.y+=ny*overlap*.5;}
      const normal=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(normal<0){const impulse=-(1+.83)*normal/2;
        if(drag?.ball!==a){a.vx-=impulse*nx;a.vy-=impulse*ny;}
        if(drag?.ball!==b){b.vx+=impulse*nx;b.vy+=impulse*ny;}
      }
    }
  }
  function animate(ts){raf=0;if(!inView||document.hidden){last=0;return;}
    const dt=Math.min(38,last?ts-last:16.667);last=ts;
    if(!quiet())step(dt);
    draw();
    if(!quiet())request();
  }
  function request(){if(inView&&!document.hidden&&!raf)raf=requestAnimationFrame(animate);}
  function loc(e){const rect=canvas.getBoundingClientRect();return{x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 && e.pointerType==='mouse')return;
    const {x,y}=loc(e);
    let b=[...balls].reverse().find(b=>Math.hypot(b.x-x,b.y-y)<=b.r+5);
    if(!b){create(x,y);b=balls[balls.length-1];}
    drag={ball:b,pointer:e.pointerId,lastX:x,lastY:y,lastTime:performance.now()};
    b.x=Math.min(W-b.r,Math.max(b.r,x));b.y=Math.min(H-b.r,Math.max(b.r,y));b.vx=0;b.vy=0;
    canvas.setPointerCapture(e.pointerId);request();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const {x,y}=loc(e),b=drag.ball,dt=Math.max(8,performance.now()-drag.lastTime);
    b.vx=Math.max(-9,Math.min(9,(x-drag.lastX)*16/dt));b.vy=Math.max(-9,Math.min(9,(y-drag.lastY)*16/dt));
    b.x=Math.max(b.r,Math.min(W-b.r,x));b.y=Math.max(b.r,Math.min(H-b.r,y));
    drag.lastX=x;drag.lastY=y;drag.lastTime=performance.now();draw();
  });
  const release=e=>{if(drag&&drag.pointer===e.pointerId){drag=null;request();}};
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  gravityButton?.addEventListener('click',()=>{
    gravity=!gravity;gravityButton.setAttribute('aria-pressed',String(gravity));gravityButton.textContent=gravity?'Gravity on':'Gravity off';
    if(gravity)balls.forEach(b=>b.vy-=1.6);
    if(quiet()){
      // With animation off show the settled state immediately.
      for(let i=0;i<120;i++)step(16.667);
    }
    request();
  });
  addButton?.addEventListener('click',()=>create(rnd(25,W-25),rnd(25,H-25)));
  resetButton?.addEventListener('click',reset);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize);
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView){last=0;request();}},{threshold:.04}).observe(stage);
  else inView=true;
  window.addEventListener('motionchange',()=>{last=0;request();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;request();}});
  resize();
})();
