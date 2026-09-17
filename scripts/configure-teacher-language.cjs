/* eslint-disable @typescript-eslint/no-require-imports */
// One-time rollout for the current Ananya teacher and its dedicated public PAL.
require('module').createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd());
const fs=require('fs'),ts=require('typescript'),Module=require('module');
const m=new Module(process.cwd()+'/src/lib/platform/language-policy.ts');m.paths=module.paths;
m._compile(ts.transpileModule(fs.readFileSync(m.id,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,m.id);
const {TEACHER_LANGUAGE_MODEL}=m.exports;
const {initializeApp,cert}=require('firebase-admin/app'),{getDatabase}=require('firebase-admin/database');
initializeApp({credential:cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,'base64').toString())),databaseURL:process.env.FIREBASE_DATABASE_URL});
async function api(path,body){const r=await fetch('https://tavusapi.com/v2/'+path,{method:body?'PATCH':'GET',headers:{'x-api-key':process.env.TAVUS_API_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok&&r.status!==304)throw Error('Provider status '+r.status);const t=await r.text();return t?JSON.parse(t):{}}
(async()=>{
 const root=getDatabase().ref('teachingGenesis'),config=(await root.child('publicPreview').get()).val();
 const ref=root.child('orgData/'+config.sourceOrgId+'/kiosks/'+config.sourceKioskId),teacher=(await ref.get()).val();
 for(const id of new Set([config.palId,teacher.visual.palId].filter(Boolean))){
  const before=await api('pals/'+id);
  await api('pals/'+id,[{op:'add',path:'/layers/llm',value:{...before.layers?.llm,model:TEACHER_LANGUAGE_MODEL,speculative_inference:true}}]);
  const after=await api('pals/'+id);if(after.layers?.llm?.model!==TEACHER_LANGUAGE_MODEL)throw Error('Model update not verified');
  console.log('Teacher language model verified');
 }
 await ref.update({'visual/llmModel':TEACHER_LANGUAGE_MODEL,'elevenLabs/llm':TEACHER_LANGUAGE_MODEL});
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
