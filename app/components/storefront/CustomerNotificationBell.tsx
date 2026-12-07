'use client';
import {useEffect,useState} from 'react';
import {Bell} from 'lucide-react';
export default function CustomerNotificationBell({lang}:{lang:'pl'|'en'}){
 const [state,setState]=useState<{authenticated:boolean;unread?:number}|null>(null);
 useEffect(()=>{let c:AbortController|undefined;let active=true;
 const refresh=()=>{c?.abort();const req=new AbortController();c=req;fetch('/api/account/notifications?view=count',{cache:'no-store',signal:req.signal}).then(r=>r.ok?r.json():null).then(d=>{if(active&&!req.signal.aborted)setState(d)}).catch(()=>{if(active&&!req.signal.aborted)setState(null)})};
 refresh();window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);window.addEventListener('rpm-notifications-change',refresh);
 return()=>{active=false;c?.abort();window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);window.removeEventListener('rpm-notifications-change',refresh)}
 },[]);
 if(!state?.authenticated)return null;const count=state.unread??0,label=lang==='en'?'Notifications':'Powiadomienia';
 return <a className="rpm-header-notifications" href="/account?tab=notifications" title={label} aria-label={label+(count?' ('+(count>=100?'99+':count)+')':'')}><Bell size={20}/>{count>0&&<i aria-hidden="true">{count>=100?'99+':count}</i>}</a>
}
