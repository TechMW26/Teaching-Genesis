'use client';
import {useEffect,useRef,type ReactNode} from 'react';

// Reveal measured lines, never partially render markdown, Hindi clusters or LaTeX.
// The full layout exists before writing begins, so the board fit remains stable.
export function ChalkWrite({value,children,delay=0,className=''}:{value:string;children:ReactNode;delay?:number;className?:string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el||!window.matchMedia)return;
  let disposed=false,animation:Animation|undefined,frame=0;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const reveal=()=>{animation?.cancel();el.style.clipPath='none'};
  const stopOnPreference=()=>{if(motion.matches)reveal()};
  motion.addEventListener('change',stopOnPreference);
  if(motion.matches||!el.animate){reveal();return()=>motion.removeEventListener('change',stopOnPreference)}
  el.style.clipPath='inset(0 100% 0 0)';
  void (async()=>{
   await document.fonts?.ready;
   if(disposed)return;
   let retries=0;
   const start=()=>{
    if(disposed)return;
    const box=el.getBoundingClientRect();
    if(!box.width||!box.height){if(retries++<30)frame=requestAnimationFrame(start);else reveal();return}
    if(motion.matches){reveal();return}
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rows:{top:number;bottom:number}[]=[];
    while(walker.nextNode()){
     const node=walker.currentNode;
     if(!node.textContent?.trim()||node.parentElement?.closest('.katex-mathml'))continue;
     const range=document.createRange();range.selectNodeContents(node);
     for(const rect of range.getClientRects())if(rect.width&&rect.height)rows.push({top:Math.max(0,(rect.top-box.top)/box.height*100-1),bottom:Math.min(100,(rect.bottom-box.top)/box.height*100+1)});
    }
    rows.sort((a,b)=>a.top-b.top);
    const lines:typeof rows=[];
    for(const row of rows){const last=lines.at(-1);if(last&&row.top<last.bottom)last.bottom=Math.max(last.bottom,row.bottom);else lines.push({...row})}
    if(!lines.length)lines.push({top:0,bottom:100});
    const frames:Keyframe[]=[];
    const clip=(top:number,bottom:number,x:number)=>`polygon(0 0,100% 0,100% ${top}%,${x}% ${top}%,${x}% ${bottom}%,0 ${bottom}%)`;
    lines.forEach((line,i)=>{frames.push({clipPath:clip(line.top,line.bottom,0),offset:i/lines.length},{clipPath:clip(line.top,line.bottom,100),offset:(i+0.98)/lines.length})});
    frames.push({clipPath:clip(100,100,100),offset:1});
    animation=el.animate(frames,{duration:Math.min(3200,Math.max(550,value.length*13)),delay,fill:'both',easing:'linear'});
    animation.onfinish=()=>{el.style.clipPath='none';animation?.cancel()};
   };
   frame=requestAnimationFrame(start);
  })().catch(reveal);
  // A resize finishes the writing rather than replaying on different line wraps.
  const resize=()=>reveal();window.addEventListener('resize',resize);
  return()=>{disposed=true;cancelAnimationFrame(frame);reveal();window.removeEventListener('resize',resize);motion.removeEventListener('change',stopOnPreference)};
 },[value,delay]);
 return <div ref={ref} className={`chalk-write ${className}`}>{children}</div>;
}
