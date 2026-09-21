import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {BoardShapes} from '@/components/kiosk/board-shapes';
import {assertBoardRequest,boardCommand,BOARD_GUIDANCE} from '@/lib/blackboard/protocol';
import {boardToolResult,EXPLAIN_BOARD} from '@/lib/blackboard/tool-result';
describe('geometric teaching visuals',()=>{
 it('draws real circles, polygons, arrows and arcs with escaped labels',()=>{
  const command=boardCommand.parse({mode:'diagram',shapes:[{kind:'circle',x:50,y:50,r:20},{kind:'polygon',points:[{x:20,y:20},{x:20,y:70},{x:60,y:70}]},{kind:'arrow',x:10,y:50,x2:90,y2:50},{kind:'arc',r:10,start:0,end:90},{kind:'label',label:'<script>alert(1)</script>'}]});
  expect(()=>assertBoardRequest(command)).not.toThrow();
  const html=renderToStaticMarkup(<BoardShapes shapes={command.shapes} title="Geometry"/>);
  expect(html).toContain('r="200"');expect(html).toContain('viewBox="0 0 1000 1000"');expect(html).toContain('<polygon');expect(html).toContain('marker-end=');expect(html).toContain(' A 100 100 ');expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>');expect(html).not.toContain('foreignObject');
 });
 it('rejects injected markup fields, unbounded coordinates and incomplete polygons',()=>{
  for(const shape of [{kind:'svg',markup:'<svg/>'},{kind:'circle',x:101},{kind:'circle',r:NaN},{kind:'line',href:'https://evil.test'}])expect(boardCommand.safeParse({mode:'diagram',shapes:[shape]}).success).toBe(false);
  expect(()=>assertBoardRequest(boardCommand.parse({mode:'diagram',shapes:[{kind:'polygon',points:[{x:20,y:20}]}]}))).toThrow();
 });
 it('acknowledges the exact tool call and directs post-drawing speech',()=>{
  expect(boardToolResult('c','t',EXPLAIN_BOARD)).toMatchObject({event_type:'conversation.tool_result',conversation_id:'c',properties:{tool_call_id:'t',name:'show_blackboard',status:'success',output:EXPLAIN_BOARD}});
  expect(boardToolResult('c','t','x'.repeat(3000),'error').properties.output).toHaveLength(1400);
  expect(BOARD_GUIDANCE).toContain('NOT the end of a teaching turn');
 });
});
