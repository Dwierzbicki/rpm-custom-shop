import {NextResponse} from 'next/server';
import {ensureDashboard,loadDashboard} from '../../../lib/customer-dashboard';
import {getDbPool} from '../../../lib/db';
import {ensureNativeAccounts,manageNativeCustomer,type AdminCustomerAction} from '../../../lib/native-customer-db';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{
  const params=new URL(request.url).searchParams;
  const detail=params.get('id');
  if(detail!==null){
   if(!/^[1-9][0-9]{0,17}$/.test(detail))return reply({error:'Niepoprawne konto.'},400);
   const orderPage=Number(params.get('orderPage')??'1');if(!Number.isInteger(orderPage)||orderPage<1||orderPage>100000)return reply({error:'Niepoprawna strona.'},400);
   await ensureDashboard();const db=getDbPool();
   const r=await db.query('SELECT id::text,email,display_name,verified_at,last_login_at,blocked_at,password_changed_at,terms_version,terms_accepted_at FROM rpm_native_customers WHERE id=$1',[detail]);if(!r.rowCount)return reply({error:'Nie znaleziono konta.'},404);
   const dashboard=await loadDashboard(detail,orderPage);
   return reply({customer:r.rows[0],...dashboard});
  }
  const q=(params.get('q')??'').trim(),status=params.get('status')??'',page=Number(params.get('page')??'1');
  if(q.length>254||!['','active','blocked'].includes(status)||!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawny filtr'},400);
  await ensureDashboard();const db=getDbPool(),args=[q.toLowerCase(),status];
  const where=" WHERE ($1='' OR strpos(lower(c.email),$1)>0 OR strpos(lower(c.display_name),$1)>0) AND ($2='' OR ($2='active' AND c.blocked_at IS NULL) OR ($2='blocked' AND c.blocked_at IS NOT NULL))";
  const [customers,count,summary,history,privacy]=await Promise.all([
   db.query("SELECT c.id::text,c.email,c.display_name,c.verified_at,c.last_login_at,c.blocked_at,(SELECT count(*)::int FROM rpm_native_sessions s WHERE s.customer_id=c.id AND s.expires_at>NOW()) AS active_sessions,(SELECT count(*)::int FROM rpm_orders o WHERE o.customer->>'accountId'=c.id::text) AS order_count,(SELECT count(*)::int FROM rpm_customer_garage g WHERE g.customer_id=c.id) AS garage_count FROM rpm_native_customers c"+where+" ORDER BY c.id DESC LIMIT 25 OFFSET $3",[...args,(page-1)*25]),
   db.query("SELECT count(*)::int AS count FROM rpm_native_customers c"+where,args),
   db.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE blocked_at IS NOT NULL)::int AS blocked,count(*) FILTER(WHERE verified_at>NOW()-interval '7 days')::int AS new_week FROM rpm_native_customers"),
   db.query("SELECT id::text,customer_id::text,action,created_at FROM rpm_native_admin_actions ORDER BY id DESC LIMIT 25"),
   db.query("SELECT p.id::text,p.customer_id::text,p.kind,p.created_at,p.resolved_at,p.created_at+interval '1 month' AS due_at,c.email FROM rpm_customer_privacy_requests p LEFT JOIN rpm_native_customers c ON c.id=p.customer_id ORDER BY (p.resolved_at IS NOT NULL),p.created_at LIMIT 100")
  ]);
  return reply({customers:customers.rows,total:count.rows[0].count,summary:summary.rows[0],history:history.rows,privacy:privacy.rows,page});
 }catch{return reply({error:'Nie udało się odczytać użytkowników.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return reply({error:'Wymagany JSON.'},415);
 try{
  const raw=await boundedAuthBody(request,2048);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
  let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
  if(b?.action==='privacy_resolved'){
   if(typeof b.id!=='string'||!/^[1-9][0-9]{0,17}$/.test(b.id)||typeof b.resolution!=='string'||b.resolution.trim().length<10||b.resolution.length>500)return reply({error:'Podaj opis faktycznie wykonanej obsługi wniosku (10–500 znaków).'},400);
   await ensureDashboard();const result=await getDbPool().query('UPDATE rpm_customer_privacy_requests SET resolved_at=NOW(),resolution=$2 WHERE id=$1 AND resolved_at IS NULL RETURNING id',[b.id,b.resolution.trim()]);return result.rowCount?reply({ok:true}):reply({error:'Wniosek nieaktualny.'},409);
  }
  if(!b||typeof b.id!=='string'||!/^[1-9][0-9]{0,18}$/.test(b.id)||(b.id.length===19&&b.id>'9223372036854775807')||!['block','unblock','revoke'].includes(b.action))return reply({error:'Niepoprawna operacja.'},400);
  if(!await manageNativeCustomer(b.id,b.action as AdminCustomerAction))return reply({error:'Nie znaleziono konta.'},404);
  return reply({ok:true});
 }catch{return reply({error:'Nie udało się zmienić statusu konta.'},503)}
}
