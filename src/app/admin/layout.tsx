import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { canManage } from '@/lib/platform/policy';
import { rootRef } from '@/lib/platform/store';
import { Shell } from '@/components/platform/shell';
export default async function Layout({children}:{children:React.ReactNode}){const user=await getSession();if(!user)redirect('/login');if(!canManage(user.role))redirect('/dashboard');const org=(await rootRef(`organisations/${user.orgId}`).get()).val();return <Shell user={user} orgName={org?.name||'Guruji'}>{children}</Shell>;}
