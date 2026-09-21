/* eslint-disable @typescript-eslint/no-require-imports */
require('module').createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd());
const fs=require('fs'),ts=require('typescript'),Module=require('module');
const compiled=ts.transpileModule(fs.readFileSync('src/lib/blackboard/protocol.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const m=new Module(process.cwd()+'/src/lib/blackboard/protocol.ts');m.paths=module.paths;m._compile(compiled,m.id);
const {boardToolArguments,BOARD_GUIDANCE}=m.exports;
const languageModule=new Module(process.cwd()+'/src/lib/platform/language-policy.ts');languageModule.paths=module.paths;languageModule._compile(ts.transpileModule(fs.readFileSync('src/lib/platform/language-policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,languageModule.id);
const {withLanguageContinuity}=languageModule.exports;
const teacherModule=new Module(process.cwd()+'/src/lib/platform/teacher-prompt.ts');teacherModule.paths=module.paths;teacherModule._compile(ts.transpileModule(fs.readFileSync('src/lib/platform/teacher-prompt.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,teacherModule.id);
const updatedPrompt=prompt=>withLanguageContinuity(prompt.replace(/^# ROLE[\s\S]*?Be a teacher first, not just an answer generator\.\s*/,teacherModule.exports.TEACHER_PROMPT+'\n\n').replace(/DIGITAL BLACKBOARD[\s\S]*$/,'').trim())+'\n\n'+BOARD_GUIDANCE;
const {z}=require('zod');
const {initializeApp,cert}=require('firebase-admin/app'),{getDatabase}=require('firebase-admin/database');
initializeApp({credential:cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,'base64').toString())),databaseURL:process.env.FIREBASE_DATABASE_URL});
const root=getDatabase().ref('teachingGenesis');
async function api(path,body,method=body?'POST':'GET') {
 const r=await fetch('https://tavusapi.com/v2/'+path,{method,headers:{'x-api-key':process.env.TAVUS_API_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const text=await r.text();if(!r.ok && r.status!==304)throw Error('Provider status '+r.status+' '+text.slice(0,150));return text?JSON.parse(text):{};
}
(async()=>{
 const schema=z.toJSONSchema(boardToolArguments,{io:'input'});delete schema.$schema;
 const tool={name:'show_blackboard',description:'When the learner asks for a drawing or diagram, you MUST call this tool with the new figure after a brief spoken introduction and before the detailed explanation. For other teaching, display one useful visual for the current step. After the tool result, speak the explanation; do not call this tool again for the same step. Supports chalk notes, equations, geometric SVG shapes, labelled flowcharts, images and academic questions. Do not redraw instead of speaking. Basic greetings, class/name/subject selection and readiness checks are spoken only. Use question mode for actual learning exercises. Videos only when explicitly requested with userRequestedVideo=true. Keep content concise and in the established learner language.',origin:'llm',on_call:'passthrough',on_resolve:'generate_response',delivery:{app_message:true},parameters:schema};
 if(JSON.stringify(schema).length+tool.description.length>10000)throw Error('Tool schema exceeds provider limit');
 let id=(await root.child('blackboardToolId').get()).val();
 if(!id){const created=await api('tools',tool);id=created.tool_id;await root.child('blackboardToolId').set(id)}
 else await api('tools/'+id,tool,'PATCH');
 const config=(await root.child('publicPreview').get()).val();
 const ref=root.child('orgData/'+config.sourceOrgId+'/kiosks/'+config.sourceKioskId);
 const teacher=(await ref.get()).val();
 for(const palId of new Set([config.palId,teacher.visual.palId].filter(Boolean))) {
  await api('pals/'+palId+'/tools',{tool_ids:[id]});
  const pal=await api('pals/'+palId);
  if(pal.system_prompt!==updatedPrompt(pal.system_prompt))await api('pals/'+palId,[{op:'add',path:'/system_prompt',value:updatedPrompt(pal.system_prompt)}],'PATCH');
  const attached=await api('pals/'+palId+'/tools');
  if(!attached.data?.some(t=>t.tool_id===id))throw Error('Tool attachment not verified');
  console.log('Blackboard tool attached and verified');
 }
 const prompt=teacher.elevenLabs.systemPrompt;
 if(prompt!==updatedPrompt(prompt))await ref.child('elevenLabs/systemPrompt').set(updatedPrompt(prompt));
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
