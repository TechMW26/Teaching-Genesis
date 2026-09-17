import {attachBlackboard} from "@/lib/blackboard/provider";
import 'server-only';
import {TEACHER_LANGUAGE_MODEL} from './language-policy';
import {randomUUID} from 'node:crypto';
import {rootRef} from './store';
import {tavusRequest} from './tavus-client';
import {TavusRequestError} from './tavus-errors';
import {TEACHER_PROMPT} from './teacher-prompt';
import {buildFullPalPayload} from '@/lib/tavus-payloads';
async function exists(id?:string) {
  if(!id)return false;
  try {await tavusRequest(`pals/${encodeURIComponent(id)}`);return true;}
  catch(e) {if(e instanceof TavusRequestError && e.invalidPal)return false;throw e;}
}
export async function ensurePreviewPal(config:{faceId:string;palId?:string;name:string;voiceId?:string}) {
  if(await exists(config.palId))return config.palId!;
  const lock=rootRef('previewProvisionLease'),token=randomUUID(),now=Date.now();
  const claim=await lock.transaction(v=>v?.expiresAt>now?undefined:{token,expiresAt:now+90000});
  if(!claim.committed)throw new Response('Ananya is reconnecting. Please try again shortly.',{status:503});
  try {
    const current=(await rootRef('publicPreview').get()).val();
    if(await exists(current?.palId))return current.palId as string;
    const payload=buildFullPalPayload({name:`${config.name} · Public preview`,faceId:config.faceId,voiceId:config.voiceId,elevenLabsApiKey:process.env.ELEVENLABS_API_KEY,systemPrompt:TEACHER_PROMPT+'\nPUBLIC PREVIEW: No school records or persistent account memory are available. Use the selected conversational role. Never claim access to private records.',language:'hi',llmModel:TEACHER_LANGUAGE_MODEL});
    const pal=await tavusRequest<{pal_id:string}>('pals',{...payload,languages:['hi','en'],disclosure_type:'off'});
    try {await attachBlackboard(pal.pal_id);await rootRef('publicPreview').update({palId:pal.pal_id});}
    catch(e) {await tavusRequest(`pals/${pal.pal_id}`,undefined,'DELETE').catch(()=>{});throw e;}
    return pal.pal_id;
  } finally {await lock.transaction(v=>v?.token===token?null:v);}
}
