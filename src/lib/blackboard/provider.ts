import 'server-only';
import {rootRef} from '@/lib/platform/store';
import {tavusRequest} from '@/lib/platform/tavus-client';
export async function attachBlackboard(palId:string) {
 const id=(await rootRef('plotBlackboardToolId').get()).val();
 if(!id)throw Error('Teacher board tool has not been configured.');
 await tavusRequest(`pals/${encodeURIComponent(palId)}/tools`,{tool_ids:[id]});
}
