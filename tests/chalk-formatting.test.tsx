// @vitest-environment jsdom
import React from 'react';
import {render,screen,cleanup} from '@testing-library/react';
import {afterEach,it,expect} from 'vitest';
import {ChalkText} from '@/components/kiosk/chalk-text';
import {chalkDisplayEquation,chalkMarkdown} from '@/lib/blackboard/chalk';
afterEach(cleanup);
it('formats headings, lists, emphasis and inline maths instead of exposing markup',()=>{const {container}=render(<ChalkText value={'## Area\n\n**Radius** = 7\n\n1. Square the radius\n2. Multiply by $\\pi$'}/>);expect(screen.getByText('Area').tagName).toBe('STRONG');expect(container.querySelectorAll('ol li')).toHaveLength(2);expect(container.querySelector('.katex')).toBeTruthy();expect(container.textContent).not.toContain('**')});
it('preserves Hindi and blanks while formatting question options',()=>{const {container}=render(<ChalkText inline value={'**उत्तर** ____ है। $x^2$'}/>);expect(container.textContent).toContain('उत्तर ____ है।');expect(container.querySelector('.katex')).toBeTruthy()});
it('does not execute HTML or load images/links supplied in prose',()=>{const {container}=render(<ChalkText value={'<script>alert(1)</script>\n\n![diagram](https://untrusted.example/img) [open](javascript:alert(1))'}/>);expect(container.querySelector('script,img,a,iframe')).toBeNull()});
it('typesets supported math wrappers and preserves aligned line breaks',()=>{expect(chalkDisplayEquation('$$\\frac{1}{2}$$')).toBe('\\frac{1}{2}');expect(chalkDisplayEquation('\\[x^2\\]')).toBe('x^2');expect(chalkDisplayEquation('```latex\nx^2\n```')).toBe('x^2');expect(chalkDisplayEquation(String.raw`\begin{aligned}a&=1\\b&=2\end{aligned}`)).toContain('\\\\b');expect(chalkMarkdown('Area \\(x^2\\)')).toBe('Area $$x^2$$')});
it('does not mistake LaTeX commands beginning with n for escaped newlines',()=>{expect(chalkMarkdown(String.raw`$a\neq b$, $\nabla f$, $x\notin S$`)).toBe(String.raw`$a\neq b$, $\nabla f$, $x\notin S$`)});
