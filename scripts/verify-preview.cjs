/* eslint-disable @typescript-eslint/no-require-imports -- Node verification script. */
const assert = require('node:assert/strict');
const base=process.env.TEST_BASE_URL || 'http://localhost:3101';
(async()=>{
  assert.equal((await fetch(base+'/preview')).status,200);
  assert.equal((await fetch(base+'/api/public/kiosks/learning-guide/tavus-session',{method:'POST'})).status,401);
  const bad=await fetch(base+'/api/preview/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'superadmin'})});
  assert.equal(bad.status,400);
  for(const role of ['student','teacher','parent']){
    const response=await fetch(base+'/api/preview/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});
    assert.equal(response.status,200,await response.clone().text());
    const session=await response.json();
    assert.ok(session.conversation_url);assert.ok(session.meeting_token);
    const cookie=response.headers.get('set-cookie').split(';')[0];
    try {
      const wrong=await fetch(base+'/api/preview/session',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({conversationId:session.conversation_id})});
      assert.equal(wrong.status,404);
      const duplicate=await fetch(base+'/api/preview/session',{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({role})});
      assert.equal(duplicate.status,409);
    } finally {
      const end=await fetch(base+'/api/preview/session',{method:'DELETE',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({conversationId:session.conversation_id})});
      assert.equal(end.status,200,await end.text());
    }
    console.log(role+': private demo created, ownership protected, duplicate blocked, ended');
  }
})().catch(e=>{console.error(e.message);process.exit(1)});
