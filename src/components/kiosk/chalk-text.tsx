import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import {chalkMarkdown} from '@/lib/blackboard/chalk';
import {ChalkWrite} from './chalk-write';

export function ChalkText({value,inline=false,animate=true,delay=0}:{value:string;inline?:boolean;animate?:boolean;delay?:number}){
 const text=<Markdown skipHtml remarkPlugins={[remarkGfm,remarkMath]} rehypePlugins={[[rehypeKatex,{trust:false,strict:'ignore',maxExpand:100,throwOnError:false}]]} components={{
  p:({children})=>inline?<span>{children}</span>:<p>{children}</p>,
  a:({children})=><span>{children}</span>,
  img:({alt})=><span>{alt}</span>,
  input:()=>null,
  h1:({children})=><strong className="chalk-subheading">{children}</strong>,
  h2:({children})=><strong className="chalk-subheading">{children}</strong>,
  h3:({children})=><strong className="chalk-subheading">{children}</strong>,
 }}>{chalkMarkdown(value)}</Markdown>;
 return animate?<ChalkWrite value={value} delay={delay} className="chalk-formatted">{text}</ChalkWrite>:<span className="chalk-formatted">{text}</span>;
}
