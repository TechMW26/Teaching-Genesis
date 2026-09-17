import React from 'react';
import {describe,it,expect,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TeachingBoard} from '@/components/kiosk/teaching-board';
import {boardCommand} from '@/lib/blackboard/protocol';
const props={busy:false,onClose:vi.fn(),onSearch:vi.fn(),onMediaPlaying:vi.fn()};
describe('teaching board rendering',()=>{
 it('renders equations with accessible mathematical markup',()=>{const html=renderToStaticMarkup(<TeachingBoard {...props} page={boardCommand.parse({mode:'equation',title:'Energy',equations:['E=mc^2']})}/>);expect(html).toContain('<math');expect(html).toContain('Energy')});
 it('escapes diagram labels rather than executing markup',()=>{const html=renderToStaticMarkup(<TeachingBoard {...props} page={boardCommand.parse({mode:'diagram',title:'Water cycle',nodes:[{id:'a',label:'<script>bad()</script>',x:20,y:30},{id:'b',label:'Condensation',x:75,y:30}],edges:[{from:'a',to:'b'}]})}/>);expect(html).toContain('Condensation');expect(html).not.toContain('<script>');expect(html).toContain('Condensation')});
 it('provides video controls and source attribution',()=>{const html=renderToStaticMarkup(<TeachingBoard {...props} page={{...boardCommand.parse({mode:'video',userRequestedVideo:true}),media:[{title:'Learning video',url:'https://upload.wikimedia.org/example.webm',source:'https://commons.wikimedia.org/wiki/File:example',credit:'CC BY',kind:'video'}]}}/>);expect(html).toContain('<video');expect(html).toContain('controls');expect(html).toContain('CC BY');expect(html).not.toContain('autoPlay');expect(html).not.toContain('<input');expect(html).not.toContain('<form');expect(html).toContain('Annotation tools')});
});
