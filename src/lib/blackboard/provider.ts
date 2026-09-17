import 'server-only';
import {rootRef} from '@/lib/platform/store';
import {tavusRequest} from '@/lib/platform/tavus-client';
export async function attachBlackboard(palId:string) {
 const id=(await rootRef('blackboardToolId').get()).val();
 if(id)await tavusRequest(`pals/${encodeURIComponent(palId)}/tools`,{tool_ids:[id]});
}
