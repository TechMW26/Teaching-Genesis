import {shouldDisplayQuestion} from './question-intent';
import {boardCommand,decodeBoardCommand,isBoardTool, type BoardCommand} from './protocol';

// A fallback for a spoken follow-up that did not use the question tool.
// Structured questions always take precedence for their turn (preserves MCQ choices).
export function createSpokenQuestionMirror(conversationId:string){
 let learningStarted=false;
 let pending:{turn:number;prompt:string}|null=null;
 let visual:{turn:number;command:BoardCommand}|null=null;
 let latestTurn=-1,structuredTurn=-1,lastPrompt='',lastPromptTurn=-1;
 return (data:unknown):BoardCommand|null=>{
  if(typeof data==='string'){if(data.length>10000)return null;try{data=JSON.parse(data)}catch{return null}}
  if(!data||typeof data!=='object')return null;
  const event=data as {conversation_id?:string;turn_idx?:number;event_type?:string;properties?:{name?:string;arguments?:unknown;role?:string;speech?:string;text?:string;is_interrupted?:boolean;interrupted?:boolean}};
  if(event.conversation_id!==conversationId||!Number.isInteger(event.turn_idx))return null;
  const turn=event.turn_idx!;if(turn<latestTurn)return null;
  latestTurn=turn;
  const props=event.properties;
  if(event.event_type==='conversation.tool_call'&&isBoardTool(props?.name)){
   try{
    const command=decodeBoardCommand(props!.arguments);
    if(command.mode==='clear'){learningStarted=false;pending=null;visual=null}
    else if(command.question&&shouldDisplayQuestion(command.question)){
     learningStarted=true;structuredTurn=turn;lastPrompt=command.question.prompt;visual=command.mode==='question'?null:{turn,command};
    }else if(command.mode!=='question'){
     learningStarted=true;visual={turn,command};
     if(pending?.turn===turn)return {...command,question:boardCommand.parse({mode:'question',question:{id:'spoken-'+turn,type:'short_verbal',prompt:pending.prompt}}).question};
    }else if(command.question&&shouldDisplayQuestion(command.question)){
     learningStarted=true;structuredTurn=turn;lastPrompt=command.question.prompt;visual=null;
    }
   }catch{}
   return null;
  }
  if(structuredTurn===turn||!['conversation.utterance','conversation.utterance.streaming'].includes(event.event_type||'')||!['pal','replica'].includes(props?.role||'')||props?.is_interrupted||props?.interrupted)return null;
  const speech=props?.speech||props?.text;if(typeof speech!=='string'||speech.length>10000)return null;
  const questions=speech.match(/[^.!?।\n]*[?？]/g);
  const prompt=questions?.map(s=>s.trim()).filter(Boolean).join(' ').slice(0,500);
  if(!prompt||!shouldDisplayQuestion({prompt}))return null;
  pending={turn,prompt};
  if(!learningStarted||(prompt===lastPrompt&&lastPromptTurn===turn))return null;
  lastPrompt=prompt;lastPromptTurn=turn;
  const question=boardCommand.parse({mode:'question',question:{id:'spoken-'+turn,type:'short_verbal',prompt}});
  return visual?.turn===turn?{...visual.command,question:question.question}:question;
 };
}
