'use strict';
(() => {
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const root=document.documentElement, main=$('main'), bar=$('.topbar');
  const enabled=()=>root.classList.contains('motion-ok');
  const clamp=x=>Math.min(1,Math.max(0,x));
  function smooth(a,b,x){ const t=clamp((x-a)/(b-a));return t*t*(3-2*t) }

  const pi=Math.PI;
  const folder=$('#float-folder'),handle=$('#folder-handle'),links=$('#folder-links');
  function openFolder(on) {
    folder.classList.toggle('opened',on);
    handle.setAttribute('aria-expanded',String(on));
    links.inert=!on;
  }
  handle.addEventListener('click',()=>openFolder(!folder.classList.contains('opened')));
  handle.addEventListener('keydown',e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault(); openFolder(true);
      links.firstElementChild.focus({preventScroll:true});
    }
  });
  links.addEventListener('keydown',e=>{
    const items=[...links.children];
    const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:2,ArrowUp:-2}[e.key];
    if(step){
      e.preventDefault();
      items[(items.indexOf(document.activeElement)+step+items.length)%items.length].focus({preventScroll:true});
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && folder.classList.contains('opened')){
      openFolder(false); handle.focus({preventScroll:true});
    }
  });
  for(const type of ['pointerdown','focusin']) document.addEventListener(type,e=>{
    if(folder.classList.contains('opened') && !folder.contains(e.target))openFolder(false);
  });
  links.addEventListener('click',e=>{ if(e.target.closest('a'))openFolder(false) });
  for(const a of all('.profile')){
    const release=()=>{a.style.removeProperty('--mag-x');a.style.removeProperty('--mag-y')};
    a.addEventListener('pointerenter',event=>{
      if(!enabled()||event.pointerType!=='mouse')return;
      a.style.setProperty('--wipe',event.clientY<a.getBoundingClientRect().top+a.offsetHeight/2?'-105%':'105%');
    });
    a.addEventListener('pointermove',e=>{
      if(!enabled()||e.pointerType!=='mouse')return;
      const b=a.getBoundingClientRect();
      a.style.setProperty('--mag-x',((e.clientX-b.x)/b.width-.5)*15+'px');
      a.style.setProperty('--mag-y',((e.clientY-b.y)/b.height-.5)*12+'px');
    },{passive:true});
    a.addEventListener('pointerleave',release);
    a.addEventListener('pointercancel',release);
    addEventListener('motionchange',release);
  }

  const curtain=$('.flythrough'),hatch=$('.port'),banks=all('.bank');
  const canvas=$('#crossing'),ctx=canvas.getContext('2d');
  const frames=all('main > section,main > .landing').map((box,i)=>({
    box,scene:box.querySelector('.scene'),link:$('#nav a[href="#'+box.id+'"]'),
    parts:[...box.querySelectorAll([
      '.flight','.pager,#project-rail,.project-list','.bio,.orbit-playground',
      '.photo','.toolkit>div','.game-selector,.game-main,.game-info',
      '.heatmap-box,.counts-box,.activity-feed','.profile'
    ][i])]
  }));
  const sky=$('.sky');
  let W,H,ratio,visibleIndex=-1;
  function resize(){
    W=root.clientWidth;H=innerHeight;
    ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2450000/(W*H)));
    canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
    ctx?.setTransform(ratio,0,0,ratio,0,0);
  }

  // A folded paper glider. Rotate four 3D faces around their crease,
  // sort them by camera depth, then project them onto the sky.
  const vertices=[
    [0,0,1.23],[-1.08,.03,-.96],[-.09,0,-.64],
    [0,.38,-.72],[.09,0,-.64],[1.08,.03,-.96]
  ];
  const panels=[
    [0,1,2,'#ffffff','#c0dcf7'],[0,2,3,'#91bde8','#4276ab'],
    [0,3,4,'#598ac6','#1f5089'],[0,4,5,'#ffffff','#eaf5ff']
  ];
  function point(t,side,arc,rise){
    if(rise!==undefined){
      const span=Math.min(56,H*.065);
      return [( .5+side*(.5-t)*1.56 )*W,
        rise+arc*span*(.45*Math.sin(2*pi*t)+.16*Math.sin(4*pi*t))];
    }
    const turn=1.19-2.5*t;
    return [(.5+side*(turn*.82+.13*Math.sin(t*2*pi)))*W,
      (.86-.6*t+arc*.13*Math.sin(2*pi*t+.15))*H];
  }
  function paintFlight(p,dir,n,rise) {
    ctx.clearRect(0,0,W,H);
    const t=clamp(rise===undefined?(p-.06)/.85:(p-.08)/.84), arc=n%3===0?1:-1, side=-dir;
    const strength=smooth(.02,.18,t)*(1-smooth(.85,.99,t));
    if(!strength)return;
    const [cx,cy]=point(t,side,arc,rise);
    const [nx,ny]=point(t+.001,side,arc,rise);
    const heading=Math.atan2(ny-cy,nx-cx), sin=Math.sin(heading),cos=Math.cos(heading);
    const roll=side*(.17+.83*Math.sin(t*2*pi+arc*.5));
    const yaw=-.50-.23*Math.cos(pi*t);
    const scale=rise===undefined ? Math.min(W*.26,H*.31)*(1.2-.96*smooth(.18,.77,t))
      : Math.min(W*.16,H*.108,99)*(1.26-.50*t);
    const vv=vertices.map(([x,y,z])=>{
      const wing=x*Math.cos(roll)-y*Math.sin(roll), up=y*Math.cos(roll)+x*Math.sin(roll);
      const depth=z*Math.cos(yaw)-up*Math.sin(yaw), along=z*Math.sin(-yaw)-up*Math.cos(yaw);
      const k=scale*3.4/(4.8+depth);
      return [cx+k*(cos*along-sin*wing),cy+k*(sin*along+cos*wing),depth];
    });
    ctx.save();ctx.globalAlpha=strength;
    // Perspective dashes trace the actual flight path behind the wing.
    ctx.lineCap='round';ctx.lineJoin='round';
    for(let j=1;j<=26;j++){
      const v=t-.009*j;
      if(v<0)break;
      ctx.globalAlpha=strength*(1-j/27)*.81;
      ctx.strokeStyle='#315984'; ctx.lineWidth=Math.max(1.4,scale*.015);
      ctx.beginPath(); ctx.moveTo(...point(v,side,arc,rise));ctx.lineTo(...point(v-.004,side,arc,rise));ctx.stroke();
    }
    ctx.globalAlpha=strength;
    const z=face=>vv[face[1]][2]+vv[face[2]][2];
    for(const [i,j,k,light,dark] of [...panels].sort((a,b)=>z(b)-z(a))){
      const a=vv[i],b=vv[j],c=vv[k];
      const color=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);
      color.addColorStop(0,light);color.addColorStop(1,dark);
      ctx.fillStyle=color;ctx.lineWidth=1;
      ctx.strokeStyle=j===1||k===5?'#eef9ff':'#6698c7';
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
      ctx.fill();ctx.stroke();
      if(k===5){
        ctx.fillStyle='#fa5d46';ctx.beginPath();
        for(const [u,v] of [[.35,.29],[.62,.22],[.38,.13]]){
          ctx.lineTo(a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]),a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
        }
        ctx.closePath();ctx.fill();
      }
    }
    ctx.restore();
  }

  // The section boxes never move. Native touch, wheel, hash links and
  // keyboard scrolling all feed the same continuous camera coordinate.
  const banks3D=[
    [-.66,.21,1.19,-12,1],[.68,.39,1.40,14,-1],[.16,1.02,1.07,2,1],[-.07,-1.07,1.34,184,-1]
  ];
  const active=new Set();
  function release(i){
    const {scene,parts}=frames[i];
    scene.classList.remove('in-flight');
    for(const key of ['opacity','transform','transform-origin','z-index'])scene.style.removeProperty(key);
    for(const piece of parts) {
      piece.style.removeProperty('translate');piece.style.removeProperty('scale');
      piece.style.removeProperty('rotate');
    }
    active.delete(i);
  }
  function land(){
    for(const i of active) release(i);
    main.classList.remove('transit');
    curtain.hidden=true;
    sky.style.removeProperty('scale');sky.style.removeProperty('translate');
  }
  function compose(i,scale,dx,dy,alpha,angle,origin,arrival,depth){
    const {scene,parts,box}=frames[i];
    active.add(i); scene.classList.add('in-flight');
    const style=scene.style;
    style.opacity=alpha;style.zIndex=arrival?'1':'2';
    style.transformOrigin='50% '+origin+'px';
    style.transform='translate3d('+dx+'px,'+dy+'px,0) perspective('+Math.max(960,W*1.4)+'px) rotateY('+angle+'deg) scale('+scale+')';
    // Separate the foreground, lettering, and objects as the camera passes.
    parts.forEach((part,k)=>{
      const sign=k%2===0?-1:1;
      if(box.id==='moments'){
        const fan=arrival?depth:0;
        part.style.translate=((1-k)*89*fan+(arrival?0:(k-1)*32*depth))+'% '+(fan*14)+'%';
        part.style.rotate=(k-1)*(arrival?-10:18)*depth+'deg';
        part.style.scale=1-.12*fan;
      }else if(box.id==='contact'||box.id==='expertise'){
        const delay=clamp(depth*(1+k*.33));
        part.style.translate='0 '+delay*(42+k*5)+'px';
        part.style.rotate=sign*delay*4+'deg';
      }else {
        const range=arrival?6:(box.id==='home'?88:29);
        part.style.translate=sign*range*depth+'% '+(arrival?4:sign*6)*depth+'%';
      }
    });
  }
  function fly(a,b,p,metrics){
    const prev=metrics[a],next=metrics[b];
    const dir=b%2?1:-1;
    const leave=smooth(0,.55,p),enter=smooth(.27,.96,p),veil=smooth(.08,.34,p)*(1-smooth(.63,.93,p));
    for(const i of active)if(i!==a && i!==b)release(i);
    main.classList.add('transit');
    curtain.hidden=false;
    const side=dir*.135*W*Math.sin(p*pi);
    const lift=H*.045*Math.sin(2*pi*p);
    // A tall chapter retains normal vertical scrolling up to its lower edge.
    const end=prev.inset;
    const start=next.inset;
    compose(a,1/(1-.62*leave),-dir*W*.59*leave*leave,-prev.top-end-lift*leave,
      1-smooth(.16,.445,p),dir*-14*leave,H/2+end-prev.pad,false,leave);
    compose(b,.22+.78*enter,side*(1-enter),-next.top-start+lift*(1-enter),
      smooth(.265,.545,p),dir*10*(1-enter),H/2+start-next.pad,true,1-enter);
    // A near rim and four banks at different distances slide past the lens.
    const gate=.18+1.5*smooth(.17,.80,p);
    curtain.style.opacity=veil;
    hatch.style.opacity=smooth(.15,.31,p)*(1-smooth(.58,.77,p));
    hatch.style.transform='translate(-50%,-50%) translate3d('+(side*(1-enter))+'px,'+(lift*(1-enter))+'px,0) perspective('+1.6*W+'px) rotateY('+dir*12*(1-enter)+'deg) scale('+gate+')';
    banks3D.forEach(([x,y,z,r,flip],k)=>{
      const d=smooth(.14,.86,p);
      const s=.88/(z-.76*d);
      const dx=(x*dir*s*Math.max(W,.98*H))+(side*.62);
      const dy=(y*s*Math.max(H,W*.6))+lift;
      const factor=(k===2?1.23:1.04)*Math.min(s,1.7);
      banks[k].style.transform='translate(-50%,-50%) translate3d('+dx+'px,'+dy+'px,0) rotate('+(dir*r+dir*d*5)+'deg) scale('+factor*flip*dir+','+factor+')';
    });
    sky.style.scale=1+.24*veil; sky.style.translate=side*-.45+'px '+(-lift*.65)+'px';
    if(a===0)dispatchEvent(new CustomEvent('flightwind',{detail:smooth(.075,.45,p)}));
    paintFlight(p,dir,b);
  }

  // A flight between two links is an explicit action. Native document
  // scrolling never starts one. It always reflects the exact viewport.
  let frame=0, jump=null, crossing=null;
  const request=()=>{ if(!frame) frame=requestAnimationFrame(render) };
  const position=()=>frames.map(({box,scene})=>{
    const {top,height}=box.getBoundingClientRect();
    return {top,height,pad:scene.offsetTop,inset:Math.max(0,Math.min(-top,height-H))};
  });
  function current(metrics){
    let i=0;
    while(i+1<frames.length && metrics[i+1].top <= H*.45)i++;
    return i;
  }
  function mark(i,top){
    bar.classList.toggle('scrolled',top < -32 || i>0);
    if(visibleIndex===i)return;
    visibleIndex=i;
    frames.forEach(({link},k)=>{
      if(!link)return;
      if(i===k)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    if(i!==frames.length-1)openFolder(false);
  }

  function clearPass(){
    if(crossing===null)return;
    for(const i of [crossing-1,crossing]){
      const s=frames[i].scene.style;
      s.removeProperty('transform');s.removeProperty('transform-origin');
    }
    crossing=null;
    curtain.classList.remove('passing');
    curtain.hidden=true;
    sky.style.removeProperty('translate');
    sky.style.removeProperty('scale');
  }
  function finishFlight(){
    jump=null;
    if(active.size){
      land();
      dispatchEvent(new Event('flightend'));
    }
  }

  // For ordinary reading the seam between chapters is our horizon.
  // A small camera dolly is anchored there, so the two live sections
  // never cover one another. Nothing drives the scroll position or
  // continues running when the reader stops.
  function pass(i,edge){
    const p=clamp(1-edge/H);
    const dir=i%2?1:-1;
    const strength=smooth(.14,.52,p)*(1-smooth(.52,.96,p));
    if(strength<.0001) {clearPass();return}
    if(crossing!==i){clearPass();crossing=i;curtain.classList.add('passing')}
    curtain.hidden=false;
    curtain.style.opacity=strength;
    const mobile=W<650;
    const sway=Math.sin(pi*(p-.5))*dir;
    const radius=mobile?.025:.046;
    // Only dolly around the shared edge. Shadows, text and links remain
    // fully interactive even when this is the final scroll position.
    for(const [k,away] of [[i-1,true],[i,false]]){
      const {scene}=frames[k];
      const tilt=dir*strength*(away?-1:1)*(mobile?.75:2.3);
      const scale=1-radius*strength*(away?.67:1);
      scene.style.transformOrigin=away?'50% 100%':'50% 0%';
      scene.style.transform='perspective('+Math.max(W*1.8,1100)+'px) rotateY('+tilt+'deg) scale('+scale+')';
    }
    sky.style.scale=1+.058*strength;
    sky.style.translate=(.016*W*sway*strength)+'px '+(-.017*H*strength)+'px';
    // Cloud layers drift out from the seam. They sit below both chapters.
    const rise=edge + (mobile?34:45);
    for(let k=0;k<2;k++){
      const sign=k?1:-1;
      const scale=.68+.4*p;
      const x=sign*(.52+.15*p)*W-sway*W*.07;
      const y=rise-H*.5+(k?1:-1)*H*.11*(.9-p);
      banks[k].style.transform='translate(-50%,-50%) translate3d('+x+'px,'+y+'px,0) scale('+sign*scale+','+scale+')';
    }
    paintFlight(p,dir,i,rise);
  }
  function render(time){
    frame=0;
    const metrics=position(), index=current(metrics);
    mark(index,metrics[0].top);
    if(!enabled()||!ctx||document.hidden||document.querySelector('dialog[open]')){
      clearPass();finishFlight();return;
    }
    if(jump){
      const {from,to,start,origin}=jump;
      const t=clamp((time-start)/jump.duration);
      // Native anchor navigation happens before the next paint. Any
      // subsequent movement immediately gives control back to the reader.
      if(t<1 && Math.abs(metrics[to].top)<2){
        clearPass();
        const s=t*t*(3-2*t)*.66+t*.34;
        metrics[from].inset=origin;
        fly(Math.min(from,to),Math.max(from,to),from<to?s:1-s,metrics);
        request();
        return;
      }
      finishFlight();
    }
    const next=metrics.findIndex((m,k)=>k>0 && m.top>0 && m.top<H);
    if(next>0)pass(next,metrics[next].top);
    else clearPass();
  }
  // No preventDefault, scrollTo, wheel remapping, delayed cleanup or
  // snap points. Only a deliberate link click can request the full zoom.
  document.addEventListener('click',e=>{
    if(!enabled()||!ctx||e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const link=e.target.closest('a[href^="#"]');
    if(!link||link.target||link.hasAttribute('download')||link.matches('.skip'))return;
    const id=link.hash.slice(1),to=id==='top'?0:frames.findIndex(f=>f.box.id===id);
    if(to<0)return;
    const m=position(),from=current(m);
    finishFlight();clearPass();
    if(from!==to && Math.abs(m[to].top)>.7*H){
      jump={from,to,origin:-m[from].top,start:performance.now(),duration:Math.min(2040,1650+Math.abs(from-to)*65)};
    }
    request();
  });
  function cancel(){
    if(!jump)return;
    finishFlight();request();
  }
  function configure(){
    finishFlight();clearPass();
    resize();request();
  }
  for(const name of ['wheel','touchstart','pointerdown','keydown']){
    window.addEventListener(name,cancel,{passive:true,capture:true});
  }
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',configure,{passive:true});
  window.addEventListener('motionchange',configure);
  document.addEventListener('visibilitychange',()=>{cancel();request()});
  window.addEventListener('pageshow',request);
  const observer=new ResizeObserver(request);
  frames.forEach(f=>observer.observe(f.box));
  configure();
})();
