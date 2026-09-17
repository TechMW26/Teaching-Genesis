// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,cleanup,waitFor} from '@testing-library/react';
import {ChalkWrite} from '@/components/kiosk/chalk-write';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals()});
it('shows the complete content immediately for reduced motion',()=>{vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}));const {container}=render(<ChalkWrite value="Hindi">क्षेत्रफल</ChalkWrite>);expect((container.firstChild as HTMLElement).style.clipPath).toBe('none');expect(container.textContent).toBe('क्षेत्रफल')});
it('cancels the old reveal on replacement and clears it on unmount',async()=>{
 const animations:{cancel:ReturnType<typeof vi.fn>}[]=[];
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}));
 vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{cb(0);return 1});vi.stubGlobal('cancelAnimationFrame',vi.fn());
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({width:400,height:100,top:0,bottom:100,left:0,right:400,x:0,y:0,toJSON(){return {}}});
 Object.defineProperty(Range.prototype,'getClientRects',{configurable:true,value:()=>[{width:400,height:30,top:0,bottom:30}]});
 Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:()=>{const a={cancel:vi.fn()};animations.push(a);return a}});
 const {rerender,unmount}=render(<ChalkWrite value="First">First</ChalkWrite>);await waitFor(()=>expect(animations).toHaveLength(1));
 rerender(<ChalkWrite value="Second">Second</ChalkWrite>);await waitFor(()=>expect(animations).toHaveLength(2));expect(animations[0].cancel).toHaveBeenCalled();unmount();expect(animations[1].cancel).toHaveBeenCalled();
 delete (HTMLElement.prototype as unknown as {animate?:unknown}).animate;delete (Range.prototype as unknown as {getClientRects?:unknown}).getClientRects;
});
