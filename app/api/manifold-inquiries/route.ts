import {GET as quoteGet} from '../../konfigurator-kolektora/route';
import {availabilityEnabled} from '../../lib/shop-availability';
import {publicShopAvailability} from '../../lib/shop-availability-db';
import {publishedManifolds} from '../../lib/manifold-v2-catalog';
import {manifoldFamilies,manifoldParam} from '../../lib/manifold-configurator';
import {boundedAuthBody,normalizeEmail,trustedOrigin} from '../../lib/native-auth-security';
import {orderRequestHash,isValidIdempotencyKey} from '../../lib/order-idempotency';
import {allowPublicRequest} from '../../lib/public-rate-limit';
import {ensureManifoldInquiries} from '../../lib/manifold-inquiries';
import {getDbPool} from '../../lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});
const active=async()=>availabilityEnabled()&&(await publicShopAvailability()).configuratorEnabled;
const safeText=(v:unknown,max:number,required=false):v is string=>typeof v==='string'&&v.length<=max&&(!required||!!v.trim())&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
type Receipt={id:string;request_hash:string;price:number};
const receipt=(r:Receipt,hash:string)=>r.request_hash===hash?Response.json({reference:'M-'+r.id,price:r.price},{headers}):fail('Ten identyfikator został już użyty dla innego zapytania.',409);
export async function POST(request:Request){
 try{
  if(!await active())return fail('Konfigurator jest chwilowo niedostępny.',503);
  if(!trustedOrigin(request))return fail('Niedozwolone pochodzenie.',403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return fail('Wymagany JSON.',415);
  const raw=await boundedAuthBody(request,16000);if(raw===null)return fail('Zbyt duże żądanie.',413);
  const key=request.headers.get('idempotency-key');if(!isValidIdempotencyKey(key))return fail('Niepoprawny identyfikator żądania.',400);
  let b;try{b=JSON.parse(raw)}catch{return fail('Niepoprawne dane.',400)}
  const email=normalizeEmail(b?.email);
  if(!b||!safeText(b.name,120,true)||!email||!safeText(b.notes,2000)||b.consent!==true||!safeText(b.selection,6000,true)||typeof b.expectedPrice!=='number'||!Number.isFinite(b.expectedPrice)||b.expectedPrice<=0)return fail('Sprawdź dane kontaktowe i konfigurację.',400);
  const q=new URLSearchParams(b.selection);const fields=[...q.keys()];
  if(new Set(fields).size!==fields.length||q.has('format')||q.has('rodzina')===q.has('produkt'))return fail('Niepoprawna konfiguracja.',400);
  q.sort();
  const customer={name:b.name.trim(),email,notes:b.notes.trim(),consent:true};
  const hash=orderRequestHash({customer,selection:q.toString(),expectedPrice:b.expectedPrice});
  await ensureManifoldInquiries();const db=getDbPool();
  const existing=await db.query<Receipt>('SELECT id::text,request_hash,price::float8 FROM rpm_manifold_inquiries WHERE request_key=$1',[key]);
  if(existing.rows[0])return receipt(existing.rows[0],hash);
  if(!await allowPublicRequest(request,'manifold-inquiry',12,600))return fail('Za dużo zapytań. Spróbuj ponownie później.',429);
  const products=await publishedManifolds();
  const sku=q.get('produkt')??manifoldFamilies.find(f=>f.id===q.get('rodzina'))?.sku;
  const product=products.find(p=>p.sku===sku);if(!product)return fail('Kolektor nie jest dostępny.',409);
  const allowed=new Set(['rodzina','produkt','egt-note',...(product.optionGroups??[]).filter(g=>g.id!=='rpm-wastegate').map(g=>manifoldParam(g.id))]);
  if(fields.some(f=>!allowed.has(f)))return fail('Niepoprawna konfiguracja.',400);
  const url=new URL('/konfigurator',request.url);url.search=q.toString();url.searchParams.set('format','quote');
  const response=await quoteGet(new Request(url,{headers:request.headers}));if(!response.ok)return fail('Wycena chwilowo niedostępna.',503);
  const quote=await response.json();
  if(!quote.canOrder||quote.invalid||!quote.line||quote.line.productId!==product.id||quote.price!==b.expectedPrice)return fail('Cena lub konfiguracja zmieniła się. Sprawdź aktualną wycenę.',409);
  if(!await active())return fail('Konfigurator jest chwilowo niedostępny.',503);
  const configuration={sku:product.sku,name:product.name,line:quote.line,details:quote.details};
  const inserted=await db.query<Receipt>('INSERT INTO rpm_manifold_inquiries(request_key,request_hash,customer,configuration,price) VALUES($1,$2,$3::jsonb,$4::jsonb,$5) ON CONFLICT(request_key) DO NOTHING RETURNING id::text,request_hash,price::float8',[key,hash,JSON.stringify(customer),JSON.stringify(configuration),quote.price]);
  const result=inserted.rows[0]??(await db.query<Receipt>('SELECT id::text,request_hash,price::float8 FROM rpm_manifold_inquiries WHERE request_key=$1',[key])).rows[0];
  return result?receipt(result,hash):fail('Nie udało się zapisać zapytania.',503);
 }catch{return fail('Nie udało się zapisać zapytania. Spróbuj ponownie.',503)}
}
