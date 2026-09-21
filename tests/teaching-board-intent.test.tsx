// @vitest-environment jsdom
import {act,renderHook,cleanup} from '@testing-library/react';
import {afterEach,it,expect} from 'vitest';
import {useTeachingBoard} from '@/hooks/use-teaching-board';
import {boardCommand} from '@/lib/blackboard/protocol';
afterEach(cleanup);
it('does not open or displace the teacher for a basic tool question',async()=>{const {result}=renderHook(()=>useTeachingBoard());await act(async()=>{await result.current.run(boardCommand.parse({mode:'question',question:{id:'class',type:'short_verbal',prompt:'आप किस class में हैं?'}}))});expect(result.current.open).toBe(false);expect(result.current.page).toBeNull()});
it('displays easy academic questions and retains them during a readiness check',async()=>{const {result}=renderHook(()=>useTeachingBoard());const academic=boardCommand.parse({mode:'question',question:{id:'sum',type:'short_verbal',prompt:'What is 2 + 2?'}});await act(async()=>{await result.current.run(academic)});expect(result.current.open).toBe(true);await act(async()=>{await result.current.run(boardCommand.parse({mode:'question',question:{id:'ready',type:'short_verbal',purpose:'conversation',prompt:'Ready for the next one?'}}))});expect(result.current.page?.question?.id).toBe('sum')});
it('continues teaching after equations rather than waiting for another user turn',async()=>{const {result}=renderHook(()=>useTeachingBoard());let output='';await act(async()=>{output=await result.current.run(boardCommand.parse({mode:'equation',equations:['a^2+b^2=c^2']}))});expect(output).toContain('Now explain this visual aloud');expect(output).not.toContain('playback')});
