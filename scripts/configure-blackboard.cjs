/* eslint-disable @typescript-eslint/no-require-imports */
require('module').createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd());
const fs=require('fs'),ts=require('typescript'),Module=require('module');
const compiled=ts.transpileModule(fs.readFileSync('src/lib/blackboard/protocol.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const m=new Module(process.cwd()+'/src/lib/blackboard/protocol.ts');m.paths=module.paths;m._compile(compiled,m.id);
const {plotToolArguments,BOARD_GUIDANCE}=m.exports;
const languageModule=new Module(process.cwd()+'/src/lib/platform/language-policy.ts');languageModule.paths=module.paths;languageModule._compile(ts.transpileModule(fs.readFileSync('src/lib/platform/language-policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,languageModule.id);
const {withLanguageContinuity}=languageModule.exports;
const teacherModule=new Module(process.cwd()+'/src/lib/platform/teacher-prompt.ts');teacherModule.paths=module.paths;teacherModule._compile(ts.transpileModule(fs.readFileSync('src/lib/platform/teacher-prompt.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,teacherModule.id);
const lessonModule=new Module(process.cwd()+'/src/lib/platform/lesson-policy.ts');lessonModule.paths=module.paths;lessonModule._compile(ts.transpileModule(fs.readFileSync('src/lib/platform/lesson-policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,lessonModule.id);
const updatedPrompt=prompt=>lessonModule.exports.withLessonContinuity(withLanguageContinuity(prompt.replace(/^# ROLE[\s\S]*?Be a teacher first, not just an answer generator\.\s*/,teacherModule.exports.TEACHER_PROMPT+'\n\n').replace(/DIGITAL BLACKBOARD[\s\S]*$/,'').trim()))+'\n\n'+BOARD_GUIDANCE;
const {z}=require('zod');
const {initializeApp,cert}=require('firebase-admin/app'),{getDatabase}=require('firebase-admin/database');
initializeApp({credential:cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,'base64').toString())),databaseURL:process.env.FIREBASE_DATABASE_URL});
const root=getDatabase().ref('teachingGenesis');
async function api(path,body,method=body?'POST':'GET') {
 const r=await fetch('https://tavusapi.com/v2/'+path,{method,headers:{'x-api-key':process.env.TAVUS_API_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const text=await r.text();if(!r.ok && r.status!==304)throw Error('Provider status '+r.status+' '+text.slice(0,150));return text?JSON.parse(text):{};
}
(async()=>{
 const schema=z.toJSONSchema(plotToolArguments,{io:'input'});delete schema.$schema;
 const tool={name:'plot_blackboard',description:'ONE-WAY visual side effect. Give the COMPLETE teaching explanation as normal assistant speech BEFORE this tool call in the same response. Do not speak only a promise to teach; explain the concept and example. This tool never returns a result: never wait for an acknowledgement or another turn. command is compact board JSON only. Prefer local math recipes (determinant2, circle, right_triangle) for accurate calculation and layout. Spoken-only feedback and onboarding need no plot. Videos only on explicit request.',origin:'llm',on_call:'passthrough',on_resolve:'fire_and_forget',delivery:{app_message:true},parameters:schema};
 if(JSON.stringify(schema).length+tool.description.length>10000)throw Error('Tool schema exceeds provider limit');
 let id=(await root.child('plotBlackboardToolId').get()).val();
 if(!id){const created=await api('tools',tool);id=created.tool_id;await root.child('plotBlackboardToolId').set(id)}
 else await api('tools/'+id,tool,'PATCH');
 const saved=await api('tools/'+id);
 if(saved.on_call!=='passthrough'||saved.on_resolve!=='fire_and_forget')throw Error('One-way tool configuration not verified');
 const config=(await root.child('publicPreview').get()).val();
 const ref=root.child('orgData/'+config.sourceOrgId+'/kiosks/'+config.sourceKioskId);
 const teacher=(await ref.get()).val();
 for(const palId of new Set([config.palId,teacher.visual.palId].filter(Boolean))) {
  await api('pals/'+palId+'/tools',{tool_ids:[id]});
  const pal=await api('pals/'+palId);
  if(pal.system_prompt!==updatedPrompt(pal.system_prompt))await api('pals/'+palId,[{op:'add',path:'/system_prompt',value:updatedPrompt(pal.system_prompt)}],'PATCH');
  const oldId=(await root.child('blackboardToolId').get()).val();
  const before=await api('pals/'+palId+'/tools');
  if(oldId&&oldId!==id&&before.data?.some(t=>t.tool_id===oldId))await api('pals/'+palId+'/tools/'+oldId,undefined,'DELETE');
  const attached=await api('pals/'+palId+'/tools');
  if(!attached.data?.some(t=>t.tool_id===id)||attached.data?.some(t=>t.tool_id===oldId))throw Error('Tool attachment not verified');
  const verified=await api('pals/'+palId);
  if(verified.system_prompt!==updatedPrompt(pal.system_prompt))throw Error('Teacher continuity prompt not verified');
  console.log('One-way blackboard tool and continuity prompt verified');
 }
 const prompt=teacher.elevenLabs.systemPrompt;
 if(prompt!==updatedPrompt(prompt))await ref.child('elevenLabs/systemPrompt').set(updatedPrompt(prompt));
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
