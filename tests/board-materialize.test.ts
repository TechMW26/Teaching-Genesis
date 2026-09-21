import {expect,it} from 'vitest';
import {boardCommand,assertBoardRequest,parseBoardEvent,BoardCommandError} from '@/lib/blackboard/protocol';
import {materializeBoard} from '@/lib/blackboard/materialize';
import {withLessonContinuity} from '@/lib/platform/lesson-policy';
const render=(plot:unknown)=>materializeBoard(boardCommand.parse({mode:'equation',plot,equations:['wrong=99']}));
it('calculates determinants locally including negative and zero entries',()=>{
 for(const [values,result] of [[[2,3,1,4],5],[[-2,3,1,-4],5],[[0,-3,2,4],6],[[2,4,1,2],0]] as [number[],number][]){
  const command=render({kind:'determinant2',values});expect(command.equations.at(-1)?.endsWith(`=${result}`)).toBe(true);expect(command.equations).not.toContain('wrong=99');
 }
 expect(render({kind:'determinant2'}).equations[0]).toContain('ad-bc');
 for(const values of [[1,2,3],[1,2,3,1001],[1,2,3,1.5]])expect(()=>render({kind:'determinant2',values})).toThrow();
});
it('creates bounded circle and triangle geometry with calculated dimensions',()=>{
 const circle=render({kind:'circle',radius:7});expect(circle.shapes.filter(s=>s.kind==='label').map(s=>s.label)).toEqual(['r = 7','d = 14']);
 const triangle=render({kind:'right_triangle',base:3,height:4});expect(triangle.shapes[0].points).toEqual([{x:20,y:20},{x:20,y:80},{x:65,y:80}]);expect(triangle.shapes.at(-1)?.label).toBe('5');
 for(const command of [circle,triangle]){expect(()=>boardCommand.parse(command)).not.toThrow();expect(()=>assertBoardRequest(command)).not.toThrow()}
});
it('one-way plotting never needs a tool result, including malformed commands',()=>{
 const event=(name:string,command:string)=>({event_type:'conversation.tool_call',conversation_id:'c',properties:{name,tool_call_id:'t',arguments:JSON.stringify({command})}});
 expect(parseBoardEvent(event('plot_blackboard','{"mode":"clear"}'),'c')?.needsResult).toBe(false);
 expect(parseBoardEvent(event('show_blackboard','{"mode":"clear"}'),'c')?.needsResult).toBe(true);
 try{parseBoardEvent(event('plot_blackboard','bad'),'c');throw Error('expected failure')}catch(e){expect(e).toBeInstanceOf(BoardCommandError);expect((e as BoardCommandError).needsResult).toBe(false)}
});
it('refreshes continuity policy without duplicating it or losing account context',()=>{
 const once=withLessonContinuity('School context\n\nLANGUAGE POLICY\nKeep Hindi.');expect(withLessonContinuity(once)).toBe(once);
 expect(once).toContain('School context');expect(once).toContain('Keep Hindi.');
});
