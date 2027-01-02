import {getDbPool} from '../../../lib/db';
import {ensureManifoldInquiries} from '../../../lib/manifold-inquiries';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});
export async function GET(request:Request){
 try{
  const q=new URL(request.url).searchParams;
  const status=q.get('status')??'all',search=(q.get('q')??'').trim().slice(0,120),before=q.get('before')??'9223372036854775807';
  if(!['all','new','contacted','closed'].includes(status)||!/^\d{1,19}$/.test(before)||BigInt(before)>BigInt('9223372036854775807'))return fail('Niepoprawne filtry.',400);
  await ensureManifoldInquiries();const r=await getDbPool().query(`SELECT id::text,customer,configuration,price::float8,status,created_at FROM rpm_manifold_inquiries
   WHERE id<$1::bigint AND ($2='all' OR status=$2) AND ($3='' OR strpos(lower(customer->>'name'),lower($3))>0 OR strpos(lower(customer->>'email'),lower($3))>0 OR strpos(lower(configuration->>'sku'),lower($3))>0 OR strpos('m-'||id::text,lower($3))>0) ORDER BY id DESC LIMIT 51`,[before,status,search]);
  return Response.json({requests:r.rows.slice(0,50),next:r.rows.length>50?r.rows[49].id:null},{headers});
 }catch{return fail('Nie udało się pobrać zapytań.',503)}
}
export async function PATCH(request:Request){
 try{
  if(!trustedOrigin(request))return fail('Niedozwolone pochodzenie.',403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return fail('Wymagany JSON.',415);
  const raw=await boundedAuthBody(request,2048);if(raw===null)return fail('Zbyt duże żądanie.',413);
  let b;try{b=JSON.parse(raw)}catch{return fail('Niepoprawne dane.',400)}
  if(typeof b?.id!=='string'||!/^[1-9][0-9]{0,17}$/.test(b.id)||!['new','contacted','closed'].includes(b.status))return fail('Niepoprawne dane.',400);
  await ensureManifoldInquiries();const r=await getDbPool().query('UPDATE rpm_manifold_inquiries SET status=$2 WHERE id=$1 RETURNING id::text,status',[b.id,b.status]);
  return r.rowCount?Response.json({request:r.rows[0]},{headers}):fail('Nie znaleziono zapytania.',404);
 }catch{return fail('Nie udało się zapisać statusu.',503)}
}
