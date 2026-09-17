// @vitest-environment jsdom
import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {TeachingQuestion} from '@/components/kiosk/teaching-question';
import {assertBoardRequest,boardCommand,teachingQuestion} from '@/lib/blackboard/protocol';
afterEach(cleanup);
const question=teachingQuestion.parse({id:'q1',type:'mcq',prompt:'Which number is prime?',options:['4','7','9']});
describe('teaching questions',()=>{
 it('sends the selected answer once without grading it',()=>{const onAnswer=vi.fn();render(<TeachingQuestion question={question} canAnswer onAnswer={onAnswer}/>);fireEvent.click(screen.getByRole('button',{name:'B. 7'}));fireEvent.click(screen.getByRole('button',{name:'A. 4'}));expect(onAnswer).toHaveBeenCalledExactlyOnceWith(question,'7');expect(screen.getByText(/Sent to Ananya/)).toBeTruthy()});
 it('prevents disconnected or held answers',()=>{const onAnswer=vi.fn();render(<TeachingQuestion question={question} canAnswer={false} onAnswer={onAnswer}/>);fireEvent.click(screen.getByRole('button',{name:'B. 7'}));expect(onAnswer).not.toHaveBeenCalled()});
 it('trims fill blank answers and blocks empty submissions',()=>{const onAnswer=vi.fn();render(<TeachingQuestion question={{...question,type:'fill_blank',options:[]}} canAnswer onAnswer={onAnswer}/>);fireEvent.click(screen.getByRole('button',{name:'Send answer'}));expect(onAnswer).not.toHaveBeenCalled();fireEvent.change(screen.getByRole('textbox'),{target:{value:' seven '}});fireEvent.click(screen.getByRole('button',{name:'Send answer'}));expect(onAnswer.mock.calls[0][1]).toBe('seven')});
 it.each(['short_verbal','long_verbal'] as const)('shows %s as an oral question',type=>{render(<TeachingQuestion question={{...question,type,options:[]}} canAnswer onAnswer={()=>{}}/>);expect(screen.getByRole('heading').textContent).toBe(question.prompt);expect(screen.queryByRole('textbox')).toBeNull();expect(screen.queryByRole('button')).toBeNull()});
 it('supplies true false options',()=>{render(<TeachingQuestion question={{...question,type:'true_false',options:[]}} canAnswer onAnswer={()=>{}}/>);expect(screen.getByRole('button',{name:'A. True'})).toBeTruthy();expect(screen.getByRole('button',{name:'B. False'})).toBeTruthy()});
 it('retains a retry after failed delivery',()=>{const onAnswer=vi.fn(()=>{throw Error('Disconnected')});render(<TeachingQuestion question={question} canAnswer onAnswer={onAnswer}/>);fireEvent.click(screen.getByRole('button',{name:'B. 7'}));expect(screen.getByRole('alert').textContent).toBe('Disconnected');expect((screen.getByRole('button',{name:'B. 7'}) as HTMLButtonElement).disabled).toBe(false)});
 it('rejects missing questions, duplicate choices, empty choices and answer keys',()=>{expect(()=>assertBoardRequest(boardCommand.parse({mode:'question'}))).toThrow();expect(()=>assertBoardRequest(boardCommand.parse({mode:'question',question:{...question,options:['A',' a ']}}))).toThrow();expect(teachingQuestion.safeParse({...question,options:[' ','a']}).success).toBe(false);expect(teachingQuestion.safeParse({...question,correctAnswer:'7'}).success).toBe(false);expect(()=>assertBoardRequest(boardCommand.parse({mode:'question',question:{...question,type:'true_false',options:['yes']}}))).toThrow()});
});
