'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
export function PreviewReadiness({ready}:{ready:boolean}) {
  const router=useRouter();
  useEffect(()=>{
    if(ready)return;
    const timer=setInterval(()=>router.refresh(),20000);
    return ()=>clearInterval(timer);
  },[ready,router]);
  return null;
}
