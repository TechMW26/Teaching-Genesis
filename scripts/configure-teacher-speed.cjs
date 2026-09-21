/* eslint-disable @typescript-eslint/no-require-imports */
require('module').createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd());
const fs=require('fs'),ts=require('typescript'),Module=require('module');
const m=new Module(process.cwd()+'/src/lib/platform/response-speed.ts');m.paths=module.paths;
m._compile(ts.transpileModule(fs.readFileSync(m.id,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,m.id);
const {TEACHER_CONVERSATIONAL_FLOW}=m.exports;
const {initializeApp,cert}=require('firebase-admin/app'),{getDatabase}=require('firebase-admin/database');
initializeApp({credential:cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,'base64').toString())),databaseURL:process.env.FIREBASE_DATABASE_URL});
async function api(path,body){const r=await fetch('https://tavusapi.com/v2/'+path,{method:body?'PATCH':'GET',headers:{'x-api-key':process.env.TAVUS_API_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok&&r.status!==304)throw Error('Provider status '+r.status);const t=await r.text();return t?JSON.parse(t):{}}
(async()=>{
 const root=getDatabase().ref('teachingGenesis'),config=(await root.child('publicPreview').get()).val();
 const teacher=(await root.child('orgData/'+config.sourceOrgId+'/kiosks/'+config.sourceKioskId).get()).val();
 for(const id of new Set([config.palId,teacher.visual.palId].filter(Boolean))){
  const before=await api('pals/'+id);
  await api('pals/'+id,[{op:'add',path:'/layers/conversational_flow',value:{...before.layers?.conversational_flow,...TEACHER_CONVERSATIONAL_FLOW}}]);
  const after=await api('pals/'+id);
  for(const [key,value] of Object.entries(TEACHER_CONVERSATIONAL_FLOW))if(after.layers?.conversational_flow?.[key]!==value)throw Error('Speed update not verified: '+key);
  if(after.layers?.llm?.model!==before.layers?.llm?.model || after.layers?.tts?.external_voice_id!==before.layers?.tts?.external_voice_id)throw Error('Unexpected voice or model change');
  console.log('Responsive turn-taking verified; teacher model and voice preserved');
 }
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
