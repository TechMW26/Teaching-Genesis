"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {BoardShape} from "@/lib/blackboard/protocol";

const colors={chalk:'#fff8dd',mint:'#c9e6c0',gold:'#f4d58a'};
function lines(text:string){
  const words=text.split(/\s+/),result:string[]=[];
  for(const word of words){
    const last=result.length-1;
    if(last>=0 && result[last].length+word.length<25)result[last]+=' '+word;
    else result.push(word);
  }
  return result;
}
export function BoardShapes({shapes,title}:{shapes:BoardShape[];title:string}){
  const marker=useId().replace(/:/g,''),content=useRef<SVGGElement>(null);
  const [viewBox,setViewBox]=useState('0 0 1000 650');
  useEffect(()=>{
    let active=true;
    void document.fonts.ready.then(()=>{
      if(!active||!content.current)return;
      const b=content.current.getBBox();
      const left=Math.min(0,b.x-32),top=Math.min(0,b.y-32);
      setViewBox(`${left} ${top} ${Math.max(1000,b.x+b.width+32)-left} ${Math.max(650,b.y+b.height+32)-top}`);
    });
    return()=>{active=false};
  },[shapes]);
  return <svg className="chalk-diagram chalk-shapes" viewBox={viewBox} role="img" aria-label={title||'Teaching diagram'}>
    <title>{title||'Teaching diagram'}</title>
    <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10" fill="none" stroke="context-stroke" strokeWidth="1.5"/></marker></defs>
    <g ref={content} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {shapes.map((s,i)=>{
        const x=(s.x??50)*10,y=(s.y??50)*6.5,r=(s.r??20)*6.5,color=colors[s.color??'chalk'];
        const x2=(s.x2??70)*10,y2=(s.y2??50)*6.5;
        const points=s.points?.map(p=>`${p.x*10},${p.y*6.5}`).join(' ');
        const a=(s.start??0)*Math.PI/180,b=(s.end??90)*Math.PI/180;
        const arc=`M ${x+r*Math.cos(a)} ${y+r*Math.sin(a)} A ${r} ${r} 0 ${Math.abs(b-a)>Math.PI?1:0} 1 ${x+r*Math.cos(b)} ${y+r*Math.sin(b)}`;
        const labelLines=lines(s.label??'');
        return <g key={i} stroke={color}>
          {s.kind==='circle'&&<circle cx={x} cy={y} r={r}/>}
          {s.kind==='ellipse'&&<ellipse cx={x} cy={y} rx={(s.w??30)*5} ry={(s.h??20)*3.25}/>}
          {s.kind==='rect'&&<rect x={x} y={y} width={(s.w??25)*10} height={(s.h??25)*6.5}/>}
          {(s.kind==='line'||s.kind==='arrow')&&<line x1={x} y1={y} x2={x2} y2={y2} markerEnd={s.kind==='arrow'?`url(#${marker})`:undefined}/>}
          {s.kind==='polygon'&&<polygon points={points}/>}
          {s.kind==='polyline'&&<polyline points={points}/>}
          {s.kind==='arc'&&<path d={arc}/>}
          {!!s.label&&<text x={x} y={s.kind==='label'?y:y-20} textAnchor="middle" fill={color} stroke="none" fontSize="34" fontFamily={'"Guruji Chalk", "Guruji Hindi Chalk", cursive'}>{labelLines.map((line,j)=><tspan key={j} x={x} dy={j?40:0}>{line}</tspan>)}</text>}
        </g>;
      })}
    </g>
  </svg>;
}
