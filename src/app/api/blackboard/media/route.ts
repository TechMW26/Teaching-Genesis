import {z} from 'zod';
import {enforceSessionRateLimit} from '@/lib/rate-limit';
import {apiError} from '@/lib/http';
import {safeMediaUrl,type BoardMedia} from '@/lib/blackboard/protocol';
export async function POST(request:Request) {
 try {
  const origin=request.headers.get('origin');if(origin && origin!==new URL(request.url).origin)throw new Response('Invalid origin',{status:403});
  const {query,kind}=z.object({query:z.string().trim().min(2).max(140),kind:z.enum(['image','video'])}).parse(await request.json());
  await enforceSessionRateLimit(request,'board-media',{limit:60,message:'Too many media searches. Please wait a few minutes.'});
  const params=new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:query+' '+(kind==='video'?'filetype:video':'filetype:bitmap|drawing'),gsrnamespace:'6',gsrlimit:'8',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'1200'});
  const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{signal:AbortSignal.timeout(12000),next:{revalidate:86400},headers:{'User-Agent':'GurujiTeachingBoard/1.0 (educational media discovery)'}});
  if(!r.ok)throw new Response('Media search is unavailable. Try a diagram instead.',{status:502});
  const data=await r.json();
  const items:BoardMedia[]=[];
  const plain=(s:string)=>s.replace(/<[^>]*>/g,'').replace(/&[^;]+;/g,' ').slice(0,180);
  const pages=Object.values(data.query?.pages || {}) as {title:string;index:number;imageinfo?:{url:string;thumburl?:string;descriptionurl:string;mime:string;extmetadata?:Record<string,{value:string}>}[]}[];
  for(const p of pages.sort((a,b)=>a.index-b.index)) {
   const i=p.imageinfo?.[0];if(!i)continue;
   if(kind==='video'&&!['video/webm','video/mp4'].includes(i.mime))continue;
   if(kind==='image'&&!i.mime.startsWith('image/'))continue;
   const url=kind==='image'?(i.thumburl||i.url):i.url;
   if(!safeMediaUrl(url))continue;
   items.push({title:p.title.replace(/^File:/,''),url,source:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(p.title),credit:plain(i.extmetadata?.Artist?.value||'Wikimedia Commons').slice(0,100)+' · '+plain(i.extmetadata?.LicenseShortName?.value||'See source for licence'),kind});
  }
  return Response.json({items:items.slice(0,4)},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return apiError(e)}
}
