'use client';
/* eslint-disable @next/next/no-img-element */
import {useState} from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import type {BoardPage} from '@/lib/blackboard/protocol';
export function TeachingBoard({page,busy,onClose,onSearch,onMediaPlaying}:{page:BoardPage|null;busy:boolean;onClose:()=>void;onSearch:(query:string,kind:'image'|'video')=>void;onMediaPlaying:(playing:boolean)=>void}) {
 const [query,setQuery]=useState(''),[kind,setKind]=useState<'image'|'video'>('image'),[selected,setSelected]=useState(''),[mediaError,setMediaError]=useState('');
 const media=page?.media?.find(item=>item.url===selected) || page?.media?.[0];
 return <section className="teaching-board" aria-label="Digital blackboard">
  <header><div><small>GURUJI CLASSROOM</small><h2>{page?.title || 'Digital blackboard'}</h2></div><button onClick={onClose} aria-label="Close blackboard">×</button></header>
  <div className="board-content" aria-live="polite">
   {busy?<p role="status">Finding learning media…</p>:null}
   {page?.error?<p role="alert">{page.error}</p>:null}
   {!page?<p>Ask Ananya to explain with an equation, draw a diagram, or show a video.</p>:null}
   {page?.text && <p className="board-notes">{page.text}</p>}
   {page?.equations.map((equation,i)=><div className="board-equation" key={i} dangerouslySetInnerHTML={{__html:katex.renderToString(equation,{displayMode:true,throwOnError:false,trust:false,strict:'ignore',maxExpand:100,output:'htmlAndMathml'})}}/>)}
   {!!page?.nodes.length && <><svg viewBox="0 0 1000 600" role="img" aria-label={page.title+' labelled diagram'} className="board-diagram"><defs><marker id="board-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#d5eab3"/></marker></defs>{page.edges.map((e,i)=>{const a=page.nodes.find(n=>n.id===e.from),b=page.nodes.find(n=>n.id===e.to);if(!a||!b)return null;return <g key={i}><line x1={a.x*10} y1={a.y*6} x2={b.x*10} y2={b.y*6} stroke="#a7c79f" strokeWidth="3" markerEnd="url(#board-arrow)"/><text x={(a.x+b.x)*5} y={(a.y+b.y)*3-12} textAnchor="middle" fill="#fff" fontSize="16">{e.label}</text></g>})}{page.nodes.map(n=><g key={n.id}><rect x={n.x*10-75} y={n.y*6-25} width="150" height="50" rx="15" fill="#244734" stroke="#c9e5b5"/><text x={n.x*10} y={n.y*6+6} textAnchor="middle" fill="#fff" fontSize="17">{n.label.length>20?n.label.slice(0,19)+'…':n.label}</text></g>)}</svg><ul className="board-labels">{page.nodes.map(n=><li key={n.id}>{n.label}</li>)}</ul></>}
   {media && <figure key={media.url}>{media.kind==='image'?<img src={media.url} alt={media.title} onError={()=>setMediaError('This image could not load. Try another result.')}/>:<video src={media.url} autoPlay controls playsInline preload="metadata" onPlay={()=>onMediaPlaying(true)} onPause={()=>onMediaPlaying(false)} onEnded={()=>onMediaPlaying(false)} onError={()=>{onMediaPlaying(false);setMediaError('This video cannot play in this browser. Try another result or open its source.')}}/>}<figcaption><a href={media.source} target="_blank" rel="noreferrer">{media.title} ↗</a><span>{media.credit}</span></figcaption></figure>}
   {mediaError && <p role="alert">{mediaError}</p>}
   {(page?.media?.length||0)>1 && <div className="board-results">{page?.media?.map(m=><button key={m.url} onClick={()=>{setSelected(m.url);setMediaError('');onMediaPlaying(false)}} aria-pressed={media===m}>{m.title}</button>)}</div>}
  </div>
  <form onSubmit={e=>{e.preventDefault();setSelected('');setMediaError('');onSearch(query,kind)}}><input aria-label="Search learning media" placeholder="Find a diagram or educational video" value={query} maxLength={140} minLength={2} required onChange={e=>setQuery(e.target.value)}/><select aria-label="Media type" value={kind} onChange={e=>setKind(e.target.value as 'image'|'video')}><option value="image">Diagram / image</option><option value="video">Video</option></select><button disabled={busy}>Find</button></form>
 </section>;
}
