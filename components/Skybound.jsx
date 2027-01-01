import React, {useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import GlassSurface, {GlassLens, GlassGroup} from './GlassSurface';
import {mountGallery} from './ProjectGallery';

// Keep real anchors and the original event listeners. The markup in
// index.html remains usable on its own and is the only content source.
function Slot({node}){
  const slot=useRef(null);
  useLayoutEffect(()=>{
    const element=slot.current;
    element.appendChild(node);
    return ()=>{ if(node.parentElement===element)element.removeChild(node) };
  },[node]);
  return <div className="glass-slot" ref={slot}/>;
}
function Toolbar({brand,nav,actions}){
  const anchors=[...nav.querySelectorAll('a')];
  const read=()=>anchors.findIndex(a=>a.hasAttribute('aria-current'));
  const [tab,setTab]=useState(read);
  useLayoutEffect(()=>{
    const changes=new MutationObserver(()=>setTab(read()));
    changes.observe(nav,{attributes:true,subtree:true,attributeFilter:['aria-current']});
    return ()=>changes.disconnect();
  },[nav]);
  const select=i=>anchors[i]?.click();
  return <GlassSurface width="100%" height="auto" borderRadius={36} className="glass-toolbar"
    tint="auto" tintOpacity={.18} frost={7} refraction={.96} depth={17}
    shine={1.16} shadow={.5} saturation={1.18} elasticity={.7}>
    <GlassLens controls={nav} value={tab} onChange={select} height={38} inset={11}/>
    <Slot node={brand}/><Slot node={nav}/><Slot node={actions}/>
  </GlassSurface>;
}
function ProjectButtons({previous,next}){
  return <GlassGroup className="gallery-pager" merge={16} depth={12} tintOpacity={.22} shine={1.12} frost={8}>
    {[previous,next].map(node=><GlassSurface key={node.id} width="var(--control)" height="var(--control)" borderRadius={24}>
      <Slot node={node}/>
    </GlassSurface>)}
  </GlassGroup>;
}
function install(parent,controls,component){
  const where=document.createElement('div');
  where.className='glass-root';
  parent.appendChild(where);
  const root=createRoot(where);
  try {
    flushSync(()=>root.render(component));
    parent.classList.add('glass-ready');
  } catch(error) {
    root.unmount();where.remove();
    for(const node of controls)parent.appendChild(node);
    console.warn('Glass controls unavailable',error);
  }
}

const header=document.querySelector('header.topbar');
const [brand,nav,actions]=header.children;
install(header,[brand,nav,actions],<Toolbar brand={brand} nav={nav} actions={actions}/>);
const pager=document.querySelector('.pager');
const [previous,next]=pager.querySelectorAll('button');
install(pager,[previous,next],<ProjectButtons previous={previous} next={next}/>);
mountGallery();
