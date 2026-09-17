import {beforeEach,describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/blackboard/provider',()=>({attachBlackboard:vi.fn()}));
const mocks=vi.hoisted(()=>({api:vi.fn(),palId:'stale',busy:false,created:0}));
vi.mock('@/lib/platform/tavus-client',()=>({tavusRequest:mocks.api}));
vi.mock('@/lib/platform/store',()=>({rootRef:(path:string)=>({
 get:async()=>({val:()=>({palId:mocks.palId})}),
 update:async(v:{palId:string})=>{mocks.palId=v.palId},
 transaction:async(fn:(v:unknown)=>unknown)=>{const value=fn(path==='previewProvisionLease'&&mocks.busy?{expiresAt:Date.now()+90000}:null);return {committed:value!==undefined}},
})}));
import {ensurePreviewPal} from '@/lib/platform/preview-pal';
import {tavusError} from '@/lib/platform/tavus-errors';
const config={name:'Ananya',faceId:'face',palId:'stale',voiceId:'v650ca13b1237'};
beforeEach(()=>{mocks.api.mockReset();mocks.palId='stale';mocks.busy=false});
describe('public conversation configuration recovery',()=>{
 it('repairs an invalid persona and persists a dedicated public PAL',async()=>{
 mocks.api.mockImplementation(async(path:string)=>{if(path==='pals/stale')throw tavusError(400,'Invalid persona_id');return {pal_id:'new-pal'}});
 expect(await ensurePreviewPal(config)).toBe('new-pal');expect(mocks.palId).toBe('new-pal');
 const payload=mocks.api.mock.calls.find(c=>c[0]==='pals')![1];
 expect(payload.disclosure_type).toBe('off');expect(payload.default_face_id).toBe('face');expect(payload.document_ids).toBeUndefined();expect(payload.layers.tts).toEqual({tts_engine:'tavus-auto',voice_id:config.voiceId});
 });
 it('keeps an external Hindi voice on ElevenLabs when repairing the preview',async()=>{
 const previous=process.env.ELEVENLABS_API_KEY;process.env.ELEVENLABS_API_KEY='test-key';
 try {
 mocks.api.mockImplementation(async(path:string)=>{if(path==='pals/stale')throw tavusError(400,'Invalid persona_id');return {pal_id:'new-pal'}});
 await ensurePreviewPal({...config,voiceId:'ftDdhfYtmfGP0tFlBYA1'});
 const payload=mocks.api.mock.calls.find(c=>c[0]==='pals')![1];
 expect(payload.layers.tts).toMatchObject({tts_engine:'elevenlabs',external_voice_id:'ftDdhfYtmfGP0tFlBYA1',api_key:'test-key'});
 expect(payload.languages).toEqual(['hi','en']);
 } finally {if(previous===undefined)delete process.env.ELEVENLABS_API_KEY;else process.env.ELEVENLABS_API_KEY=previous;}
 });
 it('does not replace a working configuration' ,async()=>{mocks.api.mockResolvedValue({pal_id:'stale'});expect(await ensurePreviewPal(config)).toBe('stale');expect(mocks.api).toHaveBeenCalledTimes(1)});
 it('does not create duplicate PALs while another repair owns the lease',async()=>{mocks.busy=true;mocks.api.mockRejectedValue(tavusError(400,'Invalid persona_id'));await expect(ensurePreviewPal(config)).rejects.toMatchObject({status:503});expect(mocks.api).toHaveBeenCalledTimes(1)});
 it('does not treat authentication or credit errors as missing PALs',async()=>{mocks.api.mockRejectedValue(tavusError(401,'Invalid access token'));await expect(ensurePreviewPal(config)).rejects.toMatchObject({status:401});expect(mocks.api).toHaveBeenCalledTimes(1)});
 it('never exposes arbitrary provider error bodies',()=>{expect(tavusError(500,'secret-value').message).not.toContain('secret-value')});
});
