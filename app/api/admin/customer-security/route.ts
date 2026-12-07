import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {authActions,ensureSecurityEvents,purgeSecurityEvents} from '../../../lib/customer-security-events';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
export async function GET(request:Request){
 try{
  await ensureSecurityEvents();await purgeSecurityEvents();
  const params=new URL(request.url).searchParams;
  const action=params.get('action')??'',outcome=params.get('outcome')??'';
  if(action&&!(authActions as readonly string[]).includes(action)||outcome&&!['success','failed','blocked'].includes(outcome))return NextResponse.json({error:'Niepoprawny filtr'},{status:400,headers});
  const args=[action,outcome];
  const [events,counts]=await Promise.all([
   getDbPool().query(`SELECT bucket,action,reason,outcome,mailbox,network,hits FROM rpm_customer_security_events WHERE bucket>NOW()-interval '30 days' AND ($1='' OR action=$1) AND ($2='' OR outcome=$2) ORDER BY bucket DESC,action,reason,mailbox,network LIMIT 250`,args),
   getDbPool().query(`SELECT action,outcome,sum(hits)::int AS count FROM rpm_customer_security_events WHERE bucket>NOW()-interval '24 hours' GROUP BY action,outcome`)
  ]);
  return NextResponse.json({events:events.rows,counts:counts.rows,retentionDays:30,checkedAt:new Date().toISOString()},{headers});
 }catch{return NextResponse.json({error:'Nie udało się pobrać logów bezpieczeństwa'},{status:503,headers})}
}
