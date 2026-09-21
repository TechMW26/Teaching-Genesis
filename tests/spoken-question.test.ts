import {expect,it} from 'vitest';
import {createSpokenQuestionMirror} from '@/lib/blackboard/spoken-question';
const begin=(mirror:ReturnType<typeof createSpokenQuestionMirror>)=>mirror({conversation_id:'c',turn_idx:1,event_type:'conversation.tool_call',properties:{name:'show_blackboard',arguments:{mode:'equation',equations:['2+2=4']}}});
const spoken=(speech:string,turn=2)=>({conversation_id:'c',turn_idx:turn,event_type:'conversation.utterance',properties:{role:'replica',speech}});
it('mirrors unstructured follow-up questions without copying the explanation',()=>{const mirror=createSpokenQuestionMirror('c');begin(mirror);const result=mirror(spoken('1 has only one factor. Take another look—which number is even and prime?'));expect(result?.question?.prompt).toBe('Take another look—which number is even and prime?');expect(result?.question?.type).toBe('short_verbal')});
it('preserves structured choices when the question is read aloud',()=>{const mirror=createSpokenQuestionMirror('c');begin(mirror);mirror({conversation_id:'c',turn_idx:2,event_type:'conversation.tool_call',properties:{name:'show_blackboard',arguments:{mode:'question',question:{id:'q',type:'mcq',prompt:'Which is prime?',options:['2','4']}}}});expect(mirror(spoken('Which is prime? 2 or 4?'))).toBeNull();expect(mirror(spoken('Why did you choose that?',3))?.question?.prompt).toBe('Why did you choose that?')});
it('rejects learner speech, other calls, old turns and interrupted speech',()=>{const mirror=createSpokenQuestionMirror('c');begin(mirror);expect(mirror({...spoken('Why?'),conversation_id:'other'})).toBeNull();expect(mirror({...spoken('Why?'),properties:{role:'user',speech:'Why?'}})).toBeNull();expect(mirror({...spoken('Why?'),properties:{role:'pal',speech:'Why?',is_interrupted:true}})).toBeNull();mirror(spoken('Next?',4));expect(mirror(spoken('Old?',3))).toBeNull()});
it('deduplicates PAL and replica events, supports Hindi and ignores ordinary notes',()=>{const mirror=createSpokenQuestionMirror('c');begin(mirror);expect(mirror(spoken('आपका उत्तर क्या है?'))?.question?.prompt).toBe('आपका उत्तर क्या है?');expect(mirror({...spoken('आपका उत्तर क्या है?'),properties:{role:'pal',speech:'आपका उत्तर क्या है?'}})).toBeNull();expect(mirror(spoken('A prime number has two factors.',3))).toBeNull()});

it('never opens the board for onboarding even if speech has a question mark',()=>{const mirror=createSpokenQuestionMirror('c');expect(mirror(spoken('Which class are you in?'))).toBeNull();begin(mirror);expect(mirror(spoken('Are you ready?',3))).toBeNull()});
it('preserves compact MCQ tools instead of replacing options with verbal fallback',()=>{const mirror=createSpokenQuestionMirror('c');mirror({conversation_id:'c',turn_idx:2,event_type:'conversation.tool_call',properties:{name:'show_blackboard',arguments:JSON.stringify({command:JSON.stringify({mode:'question',question:{id:'prime',type:'mcq',prompt:'Which is prime?',options:['2','4']}})})}});expect(mirror(spoken('Which is prime?'))).toBeNull()});
it('keeps speech before or after a one-way plot together with the worked example',()=>{
 for(const before of [true,false]){
  const mirror=createSpokenQuestionMirror('c');const utterance=spoken('The determinant is 5. What is 4 times 2 minus 3?',1);
  const plot={conversation_id:'c',turn_idx:1,event_type:'conversation.tool_call',properties:{name:'plot_blackboard',arguments:{command:'{"mode":"equation","plot":{"kind":"determinant2","values":[2,3,1,4]}}'}}};
  mirror(before?utterance:plot);const result=mirror(before?plot:utterance);
  expect(result?.plot?.kind).toBe('determinant2');expect(result?.question?.prompt).toBe('What is 4 times 2 minus 3?');
 }
});
it('preserves structured choices included with a worked example',()=>{
 const mirror=createSpokenQuestionMirror('c');
 mirror({conversation_id:'c',turn_idx:2,event_type:'conversation.tool_call',properties:{name:'plot_blackboard',arguments:{command:JSON.stringify({mode:'equation',equations:['2+2=4'],question:{id:'q',type:'mcq',prompt:'What is 3 + 3?',options:['6','9']}})}}});
 expect(mirror(spoken('What is 3 + 3?'))).toBeNull();
});
