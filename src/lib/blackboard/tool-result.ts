export function boardToolResult(conversationId:string,toolCallId:string,output:string,status:'success'|'error'='success'){
 return {message_type:'conversation',event_type:'conversation.tool_result',conversation_id:conversationId,properties:{tool_call_id:toolCallId,name:'show_blackboard',output:output.slice(0,1400),status}};
}
export const EXPLAIN_BOARD = 'Visual ready. Now explain this visual aloud in the active learner language: explain the idea and work through the example, then continue the lesson. Do not end at a drawing, ask for permission to continue, or redraw this same step. Pause only when you ask an actual learner question. Never read this acknowledgement aloud.';
