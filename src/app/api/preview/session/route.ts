import { ensurePreviewPal } from '@/lib/platform/preview-pal';
import { publicPreviewConfig } from '@/lib/platform/public-preview-config';
import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { rootRef } from '@/lib/platform/store';
import { tavusRequest } from '@/lib/platform/tavus-client';
import { previewRoles, previewOnboarding } from '@/lib/platform/preview';
import { enforceSessionRateLimit } from '@/lib/rate-limit';
import { apiError } from '@/lib/http';
export const maxDuration = 60;
const COOKIE = 'guruji_preview';
async function visitor() {
  const jar = await cookies();
  let token = jar.get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    token = randomBytes(32).toString('hex');
    jar.set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/preview',maxAge:3600});
  }
  return createHash('sha256').update(token).digest('hex');
}
function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new Response('Invalid origin',{status:403});
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const {role} = z.object({role:z.enum(previewRoles)}).strict().parse(await request.json());
    await enforceSessionRateLimit(request,'public-preview');
    const config = await publicPreviewConfig();
    if (!config?.ready) throw new Response('Ananya’s avatar is still preparing. Please try again shortly.',{status:503});
    const owner = await visitor();
    const lease = rootRef(`previewSessions/${owner}`);
    const now = Date.now();
    const claim = await lease.transaction(v=>v?.expiresAt>now ? undefined : {expiresAt:now+360000});
    if (!claim.committed) throw new Response('End your existing preview before starting another.',{status:409});
    try {
      const palId = await ensurePreviewPal(config);
      const onboarding = previewOnboarding(role,config.name);
      const data = await tavusRequest<{conversation_id:string;conversation_url:string;meeting_token?:string}>('conversations',{
        face_id:config.faceId,pal_id:palId,conversation_name:`Guruji preview · ${role}`,
        conversational_context:onboarding.context,custom_greeting:onboarding.greeting,
        require_auth:true,max_participants:2,
        properties:{max_call_duration:300,participant_left_timeout:10,participant_absent_timeout:45,enable_recording:false,apply_greenscreen:true},
      });
      try { await lease.update({conversationId:data.conversation_id}); }
      catch(e) { await tavusRequest(`conversations/${data.conversation_id}/end`,{},'POST').catch(()=>{}); throw e; }
      return Response.json(data,{headers:{'Cache-Control':'no-store'}});
    } catch(e) { await lease.remove(); throw e; }
  } catch(e) { return apiError(e); }
}
export async function DELETE(request: Request) {
  try {
    sameOrigin(request);
    const {conversationId}=z.object({conversationId:z.string().regex(/^[\w-]{1,100}$/)}).parse(await request.json());
    const lease=rootRef(`previewSessions/${await visitor()}`);
    if ((await lease.get()).val()?.conversationId!==conversationId) throw new Response('Not found',{status:404});
    await tavusRequest(`conversations/${conversationId}/end`,{},'POST');
    await lease.remove();
    return Response.json({ok:true});
  } catch(e) { return apiError(e); }
}
