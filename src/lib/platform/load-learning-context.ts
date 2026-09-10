import 'server-only';
import { orgRef, rootRef } from './store';
import type { Account } from './policy';
import { authorisedLearners, profileContext } from './learning-context';
export async function loadLearningContext(user: Account) {
  const [accounts,org,memory,...snapshots] = await Promise.all([
    rootRef('accounts').orderByChild('orgId').equalTo(user.orgId).get(),
    rootRef(`organisations/${user.orgId}`).get(),
    orgRef(user.orgId,`memories/${user.id}`).get(),
    ...['mastery','attendance','periods','curriculum'].map(kind=>orgRef(user.orgId,`records/${kind}`).orderByKey().limitToLast(200).get()),
  ]);
  const learners = authorisedLearners(user,Object.values(accounts.val() || {}));
  const ids = new Set(learners.map(a=>a.id));
  const classes = new Set([...(user.classIds || []),...learners.flatMap(a=>a.classIds || [])]);
  const grades = new Set([user.grade,...learners.map(a=>a.grade)].filter(Boolean));
  const records = snapshots.map((snapshot,i)=>({kind:['mastery','attendance','periods','curriculum'][i],records:(Object.values(snapshot.val() || {}) as Record<string,unknown>[]).filter(r=> i<2 ? ids.has(String(r.studentId)) : i===2 ? classes.has(String(r.classId)) : r.status==='approved' && grades.has(String(r.grade))).slice(-30)}));
  return profileContext(user,learners.slice(0,60),{name:org.val()?.name,board:org.val()?.board},records,memory.val()?.summary || 'No previous conversation yet');
}
