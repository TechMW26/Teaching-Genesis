import 'server-only';
import {rootRef,orgRef} from './store';
import {tavusRequest} from './tavus-client';
import type {KioskAgent} from '@/lib/types';
export async function publicPreviewConfig() {
  const config=(await rootRef('publicPreview').get()).val();
  if(!config?.enabled) return null;
  if(!config.sourceOrgId || !config.sourceKioskId) return {...config,ready:false};
  const teacher=(await orgRef(config.sourceOrgId,`kiosks/${config.sourceKioskId}`).get()).val() as KioskAgent|null;
  if(!teacher || teacher.status!=='active') return null;
  let ready=teacher.visual.status==='ready';
  if(!ready && teacher.visual.faceId && teacher.visual.status==='training') {
    const face=await tavusRequest<{status:string}>(`faces/${encodeURIComponent(teacher.visual.faceId)}`).catch(()=>null);
    ready=!!face && ['ready','completed'].includes(face.status.toLowerCase());
  }
  return {...config,name:teacher.name,slug:teacher.slug,calibration:teacher.calibration,voiceId:teacher.visual.tavusVoiceId || teacher.elevenLabs.voiceId,imageUrl:teacher.visual.imageUrl,faceId:teacher.visual.faceId,ready:ready && !!teacher.visual.faceId};
}
