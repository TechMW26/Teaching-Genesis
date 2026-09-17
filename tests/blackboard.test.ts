import {chalkEquation,chalkNotes} from '@/lib/blackboard/chalk';
import {describe,it,expect} from 'vitest';
import {assertBoardRequest,BoardCommandError,boardCommand,parseBoardEvent,safeMediaUrl} from '@/lib/blackboard/protocol';
const event=(args:unknown,conversation='c1')=>({event_type:'conversation.tool_call',conversation_id:conversation,properties:{name:'show_blackboard',tool_call_id:'t1',arguments:JSON.stringify(args)}});
describe('blackboard protocol',()=>{
 it('blocks unrequested videos',()=>{expect(()=>assertBoardRequest(boardCommand.parse({mode:'video'}))).toThrow('explicit user request');expect(()=>assertBoardRequest(boardCommand.parse({mode:'video',userRequestedVideo:true}))).not.toThrow()});
 it('parses real Tavus tool envelopes with equations intact',()=>{const r=parseBoardEvent(event({mode:'equation',equations:['E=mc^2','\\frac{1}{2}mv^2']}),'c1');expect(r?.command.equations).toEqual(['E=mc^2','\\frac{1}{2}mv^2'])});
 it('ignores tool messages from other conversations and unrelated tools',()=>{expect(parseBoardEvent(event({mode:'clear'},'other'),'c1')).toBeNull();expect(parseBoardEvent({...event({mode:'clear'}),event_type:'conversation.utterance'},'c1')).toBeNull()});
 it('retains the call id for an error acknowledgement',()=>{try{parseBoardEvent(event({mode:'unknown'}),'c1');throw Error('expected rejection')}catch(e){expect(e).toBeInstanceOf(BoardCommandError);expect((e as BoardCommandError).toolCallId).toBe('t1')}});
 it('bounds diagram coordinates, text and payload sizes',()=>{expect(boardCommand.safeParse({mode:'diagram',nodes:[{id:'a',label:'A',x:999,y:50}]}).success).toBe(false);expect(parseBoardEvent('x'.repeat(11000),'c1')).toBeNull();expect(boardCommand.safeParse({mode:'notes',text:'x'.repeat(1401)}).success).toBe(false)});
 it('does not accept executable markup or arbitrary media URLs in tool schema',()=>{expect(boardCommand.safeParse({mode:'image',url:'https://evil.test/a'}).success).toBe(false);expect(safeMediaUrl('javascript:alert(1)')).toBe(false);expect(safeMediaUrl('https://upload.wikimedia.org.evil.test/a')).toBe(false);expect(safeMediaUrl('https://upload.wikimedia.org/a.webm')).toBe(true)});
});

describe('provider chalk escaping',()=>{it('normalizes doubled LaTeX commands but preserves row breaks',()=>{expect(chalkEquation(String.raw`\\frac{1}{2} \\ x`)).toBe(String.raw`\frac{1}{2} \\ x`);expect(chalkNotes(String.raw`Radius = 7\nPi (\pi) \approx 22/7`)).toBe('Radius = 7\nPi (π) ≈ 22/7')})});
