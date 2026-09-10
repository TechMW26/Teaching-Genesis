import {describe,it,expect} from 'vitest';
import {authorisedLearners,profileContext} from '@/lib/platform/learning-context';
import {previewRoles,previewOnboarding} from '@/lib/platform/preview';
import type {Account} from '@/lib/platform/policy';
const student:Account={id:'s1',name:'Learner',email:'private@example.test',orgId:'a',role:'student',active:true,version:1,grade:'8',classIds:['8A']};
const accounts=[student,{...student,id:'s2',orgId:'b'},{...student,id:'s3',active:false},{...student,id:'s4',classIds:['9A']}];
describe('kiosk context boundaries',()=>{
 it('parents get only active linked children in their organisation',()=>expect(authorisedLearners({...student,id:'p',role:'parent',childIds:['s1','s2','s3']},accounts).map(a=>a.id)).toEqual(['s1']));
 it('teachers receive only their assigned class learners',()=>expect(authorisedLearners({...student,id:'t',role:'teacher'},accounts).map(a=>a.id)).toEqual(['s1']));
 it('students cannot preload classmates',()=>expect(authorisedLearners(student,accounts).map(a=>a.id)).toEqual(['s1']));
 it('passes known academic details without login credentials',()=>{
 const text=profileContext({...student,subjects:'Maths',preferredLanguage:'Hindi'},[student],{name:'School'},[{score:82}],'Fractions last time');
 expect(text).toContain('"grade":"8"');expect(text).toContain('Hindi');expect(text).toContain('82');expect(text).toContain('Fractions last time');expect(text).not.toContain(student.email);expect(text).toContain('Do not ask for role');
 });
 it.each(previewRoles)('onboards %s without claiming account data',role=>{
 const {greeting,context}=previewOnboarding(role);expect(greeting).toContain('class');expect(context).toContain(`selected role: ${role}`);expect(context).toContain('NO authenticated account');expect(context).toContain('one question at a time');
 });
});
