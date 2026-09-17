'use client';
import {chalkAccessibleLabel} from '@/lib/blackboard/chalk';
import {ChalkText} from './chalk-text';
import {useState} from 'react';
import type {TeachingQuestion as Question} from '@/lib/blackboard/protocol';
const labels={mcq:'Choose one answer',fill_blank:'Fill in the blank',short_verbal:'Short spoken answer',long_verbal:'Explain your answer aloud',true_false:'True or false'};
export function TeachingQuestion({question,canAnswer,onAnswer}:{question:Question;canAnswer:boolean;onAnswer:(q:Question,answer:string)=>void}){
 const [answer,setAnswer]=useState(''),[sent,setSent]=useState(false),[error,setError]=useState('');
 const send=(value:string)=>{if(sent||!canAnswer)return;try{onAnswer(question,value);setAnswer(value);setSent(true);setError('')}catch(e){setError(e instanceof Error?e.message:'Could not send answer')}};
 const options=question.type==='true_false'?(question.options.length?question.options:['True','False']):question.options;
 return <div className="teaching-question" aria-label="Teacher question"><p className="question-kind">{labels[question.type]}</p><h2><ChalkText value={question.prompt} inline/></h2>
 {(question.type==='mcq'||question.type==='true_false')&&<div className="question-options">{options.map((option,i)=><button key={i} aria-label={`${String.fromCharCode(65+i)}. ${chalkAccessibleLabel(option)}`} disabled={!canAnswer||sent} aria-pressed={sent&&answer===option} onClick={()=>send(option)}><b>{String.fromCharCode(65+i)}.</b> <ChalkText value={option} inline delay={160+i*120}/></button>)}</div>}
 {question.type==='fill_blank'&&<form onSubmit={e=>{e.preventDefault();if(answer.trim())send(answer.trim())}}><input aria-label="Your answer" maxLength={500} placeholder="Your answer" value={answer} disabled={!canAnswer||sent} onChange={e=>setAnswer(e.target.value)}/><button disabled={!canAnswer||sent||!answer.trim()}>Send answer</button></form>}
 <p className="question-instruction">{sent?'Sent to Ananya. You can also explain aloud.':!canAnswer?'Start a conversation to answer.':question.type==='long_verbal'?'Speak your explanation, including your reasoning and examples.':'You can answer aloud.'}</p>
 {error&&<p role="alert">{error}</p>}
 </div>;
}
