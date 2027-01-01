'use client';

import React, { createContext, forwardRef, useContext, useId, useImperativeHandle,
  useLayoutEffect, useRef, useEffect } from 'react';
import './GlassSurface.css';

/*
 * React Bits GlassSurface, GlassGroup and GlassLens, adapted for Skybound.
 * We only need round rectangles, the horizontal tab lens and grouped circular
 * controls. The same rounded fields, bevel refraction and spring model are
 * evaluated for these shapes. The compositor supplies the live backdrop, so
 * we never need to rasterize the text, games or photo gallery on scroll.
 */
const Group = createContext(null);
const Holder = createContext(null);
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b,x));
const mix = (a, b, t) => a+(b-a)*t;
const spring = (value=0) => ({value,speed:0,target:value});
const moving = () => document.documentElement.classList.contains('motion-ok');
const settle = (s,stiffness,damping,dt) => {
  const steps = Math.max(1,Math.ceil(dt/.004));
  const h = dt/steps;
  for(let i=0;i<steps;i++){
    s.speed += (stiffness*(s.target-s.value)-damping*s.speed)*h;
    s.value += s.speed*h;
  }
  if(Math.abs(s.speed)>.002 || Math.abs(s.target-s.value)>.0004)return true;
  s.value=s.target;s.speed=0;
  return false;
};

// Signed distance and normal to a rounded rectangle; blend neighboring
// distance fields for the liquid bridge of a grouped control.
const bendAt = (inside,bevel,amount) => {
  const u = 1-clamp(inside/bevel);
  return amount*(1-Math.sqrt(Math.max(1-u*u,0)));
};
function makePlate(width,height,pieces,look){
  const w=Math.ceil(width), h=Math.ceil(height);
  const canvas = document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx = canvas.getContext('2d');
  if (!ctx || !w || !h || !pieces.length) return;
  const map=ctx.createImageData(w,h), edge=ctx.createImageData(w,h);
  const mask=pieces.length>1 ? ctx.createImageData(w,h) : null;
  const angle=(look.lightAngle-90)*Math.PI/180, lx=Math.cos(angle), ly=Math.sin(angle);
  const reach=Math.max(look.merge*3,.001);
  const maxShift=Math.max(1,Math.min(h*.55,look.depth*3)*look.refraction);
  const bevel=Math.max(.5,Math.min(look.depth,h*mix(.36,.25,clamp(look.tintOpacity/.7))));
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    let field=1e4,nx=0,ny=0;
    for(const b of pieces){
      const x=i+.5-b.x, y=j+.5-b.y, r=b.r;
      const ax=Math.abs(x)-b.w/2+r, ay=Math.abs(y)-b.h/2+r;
      const dx=Math.max(0,ax),dy=Math.max(0,ay);
      const len=Math.sqrt(dx*dx+dy*dy);
      const d=len+Math.min(0,Math.max(ax,ay))-r;
      const gx=Math.sign(x)*(len?dx/len:Number(ax>ay));
      const gy=Math.sign(y)*(len?dy/len:Number(ay>=ax));
      const gap=Math.max(reach-Math.abs(field-d),0)/reach;
      const t=.5*gap*gap;
      nx=d<field?mix(gx,nx,t):mix(nx,gx,t);
      ny=d<field?mix(gy,ny,t):mix(ny,gy,t);
      field=Math.min(field,d)-gap*gap*gap*reach/6;
    }
    const inside=Math.max(-field,0), coverage=clamp(.5-field);
    const shifted=bendAt(inside,bevel,maxShift);
    const k=4*(j*w+i);
    map.data[k]=127.5-127*nx*shifted/maxShift;
    map.data[k+1]=127.5-127*ny*shifted/maxShift;
    map.data[k+3]=255;
    if(mask)mask.data[k+3]=255*coverage;
    // A sharp Fresnel rim, a hairline just inside it and a broad soft glint.
    const lit=Math.abs(nx*lx+ny*ly);
    const gleam=1.57*Math.exp(-1.35*inside)*clamp(1.5-inside)
                +.4*Math.pow(Math.max(1-inside/8,0),2.6);
    const shade=ny>.1 && inside>1.8;
    edge.data[k]=shade?72:255;edge.data[k+1]=shade?127:255;edge.data[k+2]=shade?181:255;
    edge.data[k+3]=255*coverage*clamp(look.shine*((.15+.85*lit*lit)*gleam*(shade?.58:1)+.26*Math.exp(-2*inside)));
  }
  function encode(image){ctx.putImageData(image,0,0);return canvas.toDataURL()}
  return {scale:maxShift*2, map:encode(map),edge:encode(edge),mask:mask&&encode(mask)};
}

function GlassCanvas({hostRef,look,group=false}){
  const id='sky-glass-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const stage=useRef(null),map=useRef(null),lens=useRef(null);
  useEffect(()=>{
    const host=hostRef.current;
    let key='';
    function refresh(){
      const w=host.offsetWidth,h=host.offsetHeight;
      if(!w||!h)return;
      const elements=group?[...host.querySelectorAll(':scope > .glass-surface')]:[host];
      const pieces=elements.map(el=>{
        const width=el.offsetWidth,height=el.offsetHeight;
        const r=Math.min(width/2,height/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0);
        return {x:(group?el.offsetLeft:0)+width/2,y:(group?el.offsetTop:0)+height/2,w:width,h:height,r};
      });
      const stamp=JSON.stringify([w,h,pieces]);
      if(stamp===key)return;
      const image=makePlate(w,h,pieces,look);
      if(!image)return;
      key=stamp;
      const s=stage.current.style;
      s.setProperty('--rim','url('+image.edge+')');
      if(image.mask)s.setProperty('--glass-mask','url('+image.mask+')');
      // Chromium supports an SVG displacement filter on the live backdrop.
      // The rim, tint and ordinary backdrop blur also work without it.
      if(window.chrome && window.CSS?.supports('backdrop-filter','url(#'+id+')')){
        map.current.setAttribute('href',image.map);
        lens.current.setAttribute('scale',String(image.scale));
        s.setProperty('--bend','url(#'+id+')');
      }
    }
    refresh();
    const size=new ResizeObserver(refresh);
    size.observe(host);
    if(group)for(const piece of host.querySelectorAll('.glass-surface'))size.observe(piece);
    return ()=>size.disconnect();
  },[hostRef,group,id,look.depth,look.refraction,look.lightAngle,look.merge,look.shine,look.tintOpacity]);
  const tint=look.tint==='auto'?'#fff':look.tint;
  const style={'--frost':look.frost+'px','--tint-color':tint,'--cover':look.tintOpacity*100+'%',
    '--shadow-opacity':look.shadow*.24,'--saturate':look.saturation,'--brightness':look.brightness};
  return <div className="glass-surface__stage" ref={stage} style={style} data-glass-stage="" aria-hidden="true">
    <svg width="0" height="0" className="glass-surface__filter" focusable="false">
      <defs><filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage ref={map} preserveAspectRatio="none" width="100%" height="100%" result="glass-normal"/>
        <feDisplacementMap ref={lens} in="SourceGraphic" in2="glass-normal" xChannelSelector="R" yChannelSelector="G"/>
      </filter></defs>
    </svg>
    <div className="glass-surface__plate" />
  </div>;
}

export const GlassGroup=forwardRef(function GlassGroup({
  children, merge=16, refraction=1,depth=20, frost=10, tint='auto', tintOpacity=.7, saturation=1,
  brightness=1,shine=1,lightAngle=0,shadow=.5,className='',...rest
},ref){
  const hostRef=useRef(null);
  useImperativeHandle(ref,()=>hostRef.current,[]);
  const material={refraction,depth,frost,tint,tintOpacity,saturation,brightness,shine,lightAngle,shadow,merge};
  return <div ref={hostRef} {...rest} className={'glass-group '+className} data-glass="">
    <GlassCanvas hostRef={hostRef} look={material} group/>
    <Group.Provider value={hostRef}>{children}</Group.Provider>
  </div>;
});

const GlassSurface=forwardRef(function GlassSurface({
  children,width=200,height=80,borderRadius=28,refraction=1,depth=20,frost=10,tint='auto',
  tintOpacity=.7,saturation=1,brightness=1,shine=1,lightAngle=0,shadow=.5,elasticity=1,
  interactive=true,followPointer=false,className='',style,onPointerDown,...rest
},ref){
  const group=useContext(Group);
  const hostRef=useRef(null);
  useImperativeHandle(ref,()=>hostRef.current,[]);
  const material={refraction,depth,frost,tint,tintOpacity,saturation,brightness,shine,lightAngle,shadow,merge:0};
  const onMove=e=>{
    if(!moving()||(!followPointer&&!e.buttons))return;
    const b=hostRef.current.getBoundingClientRect();
    hostRef.current.style.setProperty('--light-x',e.clientX-b.left+'px');
    hostRef.current.style.setProperty('--light-y',e.clientY-b.top+'px');
  };
  const press=e=>{
    onPointerDown?.(e);
    if(!interactive||!moving()||e.button||e.defaultPrevented)return;
    const node=hostRef.current;
    onMove(e);
    const gain=elasticity*Math.min(.08,4/node.offsetWidth);
    node.style.setProperty('--grow',String(1+gain));
    node.dataset.pressed='';
    const finish=()=>{
      delete node.dataset.pressed;
      for(const event of ['pointerup','pointercancel','blur'])window.removeEventListener(event,finish);
    };
    for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,finish);
  };
  return <div ref={hostRef} {...rest} className={'glass-surface '+className}
    style={{borderRadius,...style,width,height}} onPointerDown={press} onPointerMove={onMove} data-glass="">
    {!group&&<GlassCanvas hostRef={hostRef} look={material}/>}
    <div className="glass-surface__content">
      <Holder.Provider value={hostRef}><Group.Provider value={null}>{children}</Group.Provider></Holder.Provider>
    </div>
  </div>;
});

// Tabs are still links with their original href, keyboard and focus behavior.
// The lens is painted behind them and follows actual variable-width labels.
export function GlassLens({controls,value,onChange,tint='auto',height=40,inset=10}){
  const holder=useContext(Holder);
  const lens=useRef(null),selected=useRef(value);
  const refresh=useRef(null),change=useRef(onChange);
  useLayoutEffect(()=>{selected.current=value;change.current=onChange;refresh.current?.()},[value,onChange]);
  useEffect(()=>{
    if(!holder||!controls)return;
    const host=holder.current, bubble=lens.current;
    const tabs=[...controls.querySelectorAll('a')];
    const desktop=matchMedia('(min-width:901px)');
    const x=spring(), w=spring(), lift=spring();
    let over=-1, focus=-1, pointer=null, ready=false, frame=0,last=0;
    const jobs=[];
    function listen(el,type,fn,option){
      el.addEventListener(type,fn,option);jobs.push(()=>el.removeEventListener(type,fn,option));
    }
    const index=node=>tabs.findIndex(tab=>tab.contains(node));
    function tick(now){
      frame=0;
      const dt=clamp((now-last)/1000,.001,.05);last=now;
      let busy=false;
      for(const s of [x,w,lift]){
        if(!moving()){s.value=s.target;s.speed=0}
        else busy=settle(s,s===lift?430:305,s===lift?31:28,dt)||busy;
      }
      const strain=clamp(Math.abs(x.speed)*.00014,0,.16);
      const width=w.value*(1+strain)+lift.value*12;
      const tall=height*(1-strain*.44)+lift.value*9;
      bubble.style.width=width+'px';bubble.style.height=tall+'px';
      bubble.style.transform='translate3d('+(x.value-width/2)+'px,'+(-tall/2)+'px,0)';
      if(busy)frame=requestAnimationFrame(tick);
    }
    function aim(){
      const i=pointer?pointer.i:focus>=0?focus:over>=0?over:selected.current;
      const tab=tabs[i];
      const show=desktop.matches && tab && tab.offsetWidth>0;
      bubble.style.opacity=show?'1':'0';
      if(!show){ready=false;return}
      const box=host.getBoundingClientRect(),pos=tab.getBoundingClientRect();
      x.target=pointer?.dragging ? clamp(pointer.x,controls.getBoundingClientRect().left,controls.getBoundingClientRect().right)-box.left :
        pos.left+pos.width/2-box.left;
      w.target=pos.width+Math.min(inset*2,parseFloat(getComputedStyle(controls).columnGap)||16);
      lift.target=pointer&&moving()?1:0;
      if(!ready){x.value=x.target;w.value=w.target;x.speed=w.speed=0;ready=true}
      if(!frame){last=performance.now()-16;frame=requestAnimationFrame(tick)}
    }
    refresh.current=aim;
    function clear(){pointer=null;over=focus=-1;aim()}
    listen(controls,'pointerover',e=>{if(e.pointerType==='touch'||pointer)return;over=index(e.target);aim()});
    listen(controls,'pointerleave',()=>{over=-1;aim()});
    listen(controls,'focusin',e=>{focus=e.target.matches(':focus-visible')?index(e.target):-1;aim()});
    listen(controls,'focusout',()=>{focus=-1;aim()});
    listen(controls,'dragstart',e=>e.preventDefault());
    listen(controls,'pointerdown',e=>{
      const i=index(e.target);
      if(i<0||!desktop.matches||e.button||!e.isPrimary||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      pointer={i,id:e.pointerId,start:e.clientX,x:e.clientX,dragging:false};
      focus=-1;aim();
    });
    listen(window,'pointermove',e=>{
      if(!pointer||e.pointerId!==pointer.id)return;
      if(!pointer.dragging && Math.abs(e.clientX-pointer.start)<8)return;
      pointer.dragging=true;pointer.x=e.clientX;
      let best=Infinity;
      tabs.forEach((tab,i)=>{
        const r=tab.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-e.clientX);
        if(d<best){best=d;pointer.i=i}
      });
      aim();
    },{passive:true});
    listen(window,'pointerup',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      const done=pointer;pointer=null;
      over=e.pointerType==='mouse'?index(e.target):-1;
      if(done.dragging){
        // Block the physical click that follows an already committed drag.
        const block=ev=>{
          if(!ev.isTrusted || !ev.detail)return;
          ev.preventDefault();ev.stopImmediatePropagation();
          controls.removeEventListener('click',block,true);
        };
        controls.addEventListener('click',block,true);
        setTimeout(()=>controls.removeEventListener('click',block,true),160);
        const r=controls.getBoundingClientRect();
        if(e.clientX>=r.left-14 && e.clientX<=r.right+14 && e.clientY>r.top-16 && e.clientY<r.bottom+16){
          over=done.i;change.current?.(done.i);
        }
      }
      aim();
    });
    listen(window,'blur',clear);listen(window,'pointercancel',clear);
    listen(window,'motionchange',clear);listen(desktop,'change',clear);
    const sizes=new ResizeObserver(aim);
    [controls,host,...tabs].forEach(node=>sizes.observe(node));
    aim();
    return ()=>{sizes.disconnect();jobs.forEach(job=>job());cancelAnimationFrame(frame);refresh.current=null};
  },[controls,holder,height,inset]);
  return <div ref={lens} className="glass-surface__lens" data-glass-stage="" aria-hidden="true"
    style={{'--lens':tint==='auto'?'rgba(255,255,255,.45)':tint}}/>;
}

GlassGroup.displayName='GlassGroup';
GlassSurface.displayName='GlassSurface';
export default GlassSurface;
