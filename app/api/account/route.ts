import {NextResponse} from 'next/server';
import {accountFromRequest,ensureDashboard,loadCustomerView,customerAccountViews,type CustomerAccountView,normalizeProfile,saveGarage,exportAccount,submitPrivacyRequest,lockCustomerMutation} from '../../lib/customer-dashboard';
import {credential,nativeCustomer} from '../../lib/native-customer-db';
import {allowPublicRequest} from '../../lib/public-rate-limit';
import {customerSessionToken} from '../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin,passwordInput,verifyPassword,tokenHash} from '../../lib/native-auth-security';
import {getDbPool} from '../../lib/db';
import {getCatalog} from '../../lib/catalog-db';
import {verifyManualLine} from '../../lib/manual-cart-review';
import {isFmicCatalogEnabled} from '../../lib/fmic-catalog-access';
import {visibleCatalog} from '../../lib/fmic-category-membership';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const params=new URL(request.url).searchParams;
 const view=params.get('view')??'orders',page=Number(params.get('page')??'1');
 if(!customerAccountViews.includes(view as CustomerAccountView)||!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawny widok lub strona.'},400);
 const details=await loadCustomerView(user.id,view as CustomerAccountView,page);
 return reply({user:{email:user.email,display_name:user.display_name},...details});
 }catch{return reply({error:'Nie udało się pobrać konta.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const raw=await boundedAuthBody(request,16384);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Niepoprawne dane.'},400);
 await ensureDashboard();const db=getDbPool();
 if(['export','privacy'].includes(b.action)){
  if(b.action==='privacy'&&!['access','closure'].includes(b.kind))return reply({error:'Niepoprawny typ wniosku.'},400);
  const scope=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(user.id)}});
  if(!await allowPublicRequest(request,'account-sensitive',10,900)||!await allowPublicRequest(scope,'account-sensitive-user',5,900))return reply({error:'Za dużo prób. Spróbuj później.'},429);
  const current=await credential(user.email);
  if(!passwordInput(b.password)||!current||current.id!==user.id||!await verifyPassword(b.password,current.password_hash))return reply({error:'Nieprawidłowe hasło.'},403);
  const session=await nativeCustomer(customerSessionToken(request));if(session?.id!==user.id)return reply({error:'Sesja nieaktywna.'},401);
  if(b.action==='export'){
   const data=await exportAccount(user.id);if(!data)return reply({error:'Sesja nieaktywna.'},401);
   return NextResponse.json(data,{headers:{...headers,'Content-Disposition':'attachment; filename="my-rpm-dane.json"'}});
  }
  const submitted=await submitPrivacyRequest(user.id,b.kind,customerSessionToken(request));if(!submitted)return reply({error:'Sesja nieaktywna.'},401);
  return reply({ok:true,request:submitted});
 }
 if(b.action==='profile'){
 const profile=normalizeProfile(b.profile);if(!profile)return reply({error:'Sprawdź dane profilu.'},400);
 const client=await db.connect();try{await client.query('BEGIN');if(!await lockCustomerMutation(client,user.id,customerSessionToken(request))){await client.query('ROLLBACK');return reply({error:'Sesja nieaktywna.'},401)}const r=await client.query('UPDATE rpm_native_customers SET display_name=$2 WHERE id=$1 AND blocked_at IS NULL RETURNING id',[user.id,profile.name]);if(!r.rowCount){await client.query('ROLLBACK');return reply({error:'Sesja nieaktywna.'},401)}
 await client.query('INSERT INTO rpm_customer_profile(customer_id,details) VALUES($1,$2::jsonb) ON CONFLICT(customer_id) DO UPDATE SET details=EXCLUDED.details',[user.id,JSON.stringify(profile)]);await client.query('COMMIT')}catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
 return reply({ok:true});
 }
 if(b.action==='remove'){
 if(typeof b.key!=='string'||!/^[a-f0-9]{64}$/.test(b.key))return reply({error:'Niepoprawna pozycja.'},400);
 const client=await db.connect();try{await client.query('BEGIN');if(!await lockCustomerMutation(client,user.id,customerSessionToken(request))){await client.query('ROLLBACK');return reply({error:'Sesja nieaktywna.'},401)}await client.query('DELETE FROM rpm_customer_garage WHERE customer_id=$1 AND item_key=$2',[user.id,b.key]);await client.query('COMMIT');return reply({ok:true})}catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
 }
 if(b.action==='save'){
 const l=b.line;if(!l||!Number.isSafeInteger(l.qty)||l.qty<1||l.qty>50)return reply({error:'Niepoprawna ilość.'},400);
 if(typeof l.fmicSku==='string'&&l.fmicSku.length>0&&l.fmicSku.length<=120){
 if(!isFmicCatalogEnabled())return reply({error:'Katalog niedostępny.'},503);
 const r=await db.query('SELECT sku,name,proposed_gross FROM rpm_fmic_catalog WHERE sku=$1 AND '+visibleCatalog,[l.fmicSku]);const item=r.rows[0];if(!item)return reply({error:'Produkt niedostępny.'},409);
 if(!await saveGarage(user.id,{productId:0,sku:item.sku,name:item.name,qty:l.qty,unitPrice:Number(item.proposed_gross)||0,options:{},supplier:true},customerSessionToken(request)))return reply({error:'Nie można zapisać pozycji. Limit 100.'},409);
 }else{
 const result=verifyManualLine(l,await getCatalog());if(!result.ok)return reply({error:result.error},409);
 if(!await saveGarage(user.id,result.item,customerSessionToken(request)))return reply({error:'Nie można zapisać pozycji. Limit 100.'},409);
 }
 return reply({ok:true});
 }
 return reply({error:'Nieznana operacja.'},400);
 }catch{return reply({error:'Nie udało się zapisać zmian.'},503)}
}
