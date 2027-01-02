import {shopSalesAllowed} from '../../../lib/shop-availability-db';
import {closedShopApi} from '../../../lib/shop-closed-page';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {allowPublicRequest} from '../../../lib/public-rate-limit';
import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {ensureFmicRequests} from '../../../lib/fmic-quote-requests';
import {visibleCatalog} from '../../../lib/fmic-category-membership';
import {isValidIdempotencyKey,orderRequestHash} from '../../../lib/order-idempotency';
import {isFmicCatalogEnabled} from '../../../lib/fmic-catalog-access';
import {setupFeedHistory} from '../../../lib/fmic-feed-history';
import {feedAge} from '../../../lib/fmic-sync-policy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
const clean=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
export async function POST(request:Request){
 if(!await shopSalesAllowed())return closedShopApi();
 try{
  // Public requests are independent from the protected pilot; the catalog must be enabled.
  if(!isFmicCatalogEnabled()||((process.env.SITE_LOCK_ENABLED!=='1'||process.env.SHOP_AVAILABILITY_ENABLED==='1')&&process.env.FMIC_PUBLIC_QUOTE_ENABLED!=='1'))return fail('NOT_ENABLED',503);
  if(!trustedOrigin(request))return fail('ORIGIN',403);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail('INVALID',415);
  const raw=await boundedAuthBody(request,16000);if(raw===null)return fail('INVALID',413);
  let b;try{b=JSON.parse(raw)}catch{return fail('INVALID',400)}const key=request.headers.get('Idempotency-Key');
  if(!isValidIdempotencyKey(key))return fail('INVALID',400);
  const name=clean(b?.name,120),email=clean(b?.email,200),postalCode=clean(b?.postalCode,20),notes=clean(b?.notes,1000);
  if(!name||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||postalCode===null||notes===null||b?.consent!==true)return fail('INVALID',400);
  if(!Array.isArray(b.lines)||b.lines.length<1||b.lines.length>30)return fail('INVALID',400);
  const lines:{sku:string;qty:number;price:number}[]=[];const seen=new Set<string>();
  for(const l of b.lines){if(!l||typeof l.sku!=='string'||!l.sku||l.sku.length>120||seen.has(l.sku)||!Number.isSafeInteger(l.qty)||l.qty<1||l.qty>50||typeof l.price!=='number'||!Number.isFinite(l.price)||l.price<=0)return fail('INVALID',400);seen.add(l.sku);lines.push({sku:l.sku,qty:l.qty,price:l.price})}
  const customer={name,email,postalCode,notes,language:b.language==='en'?'en':'pl',consent:true};
  const hash=orderRequestHash({customer,lines});await ensureFmicRequests();const db=getDbPool();
  const replay=async()=>{const old=await db.query('SELECT id::text,request_hash,estimated_subtotal::float8 AS subtotal FROM rpm_fmic_quote_requests WHERE request_key=$1',[key]);if(!old.rows[0])return null;return old.rows[0].request_hash===hash?NextResponse.json({id:old.rows[0].id,subtotal:old.rows[0].subtotal},{headers}):fail('CONFLICT',409)};
  const existing=await replay();if(existing)return existing;
  if(!await allowPublicRequest(request,'fmic-request',12,600))return fail('RATE_LIMIT',429);
  // Public requests require a verified complete snapshot; the password-protected pilot can still test older data.
  if((process.env.SITE_LOCK_ENABLED!=='1'||process.env.SHOP_AVAILABILITY_ENABLED==='1')){
   await setupFeedHistory();
   const last=(await db.query('SELECT imported_at FROM rpm_fmic_feed_history WHERE id=1')).rows[0];
   if(feedAge(last?.imported_at?new Date(last.imported_at).toISOString():null)!=='fresh')return fail('FEED_STALE',503);
  }
  const found=await db.query('SELECT sku,name,available,proposed_gross,updated_at FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND COALESCE(data->>\'feed_missing\',\'false\')<>\'true\' AND '+visibleCatalog,[lines.map(l=>l.sku)]);
  const map=new Map(found.rows.map(r=>[r.sku,r]));const items=[];
  for(const l of lines){const p=map.get(l.sku);if(!p||p.available!==true||!Number.isFinite(Number(p.proposed_gross))||Number(p.proposed_gross)<=0||Number(p.proposed_gross)!==l.price)return fail('CATALOG_CHANGED',409);items.push({sku:l.sku,name:p.name,qty:l.qty,unitPrice:Number(p.proposed_gross),catalogUpdatedAt:p.updated_at})}
  const subtotal=Math.round(items.reduce((sum,l)=>sum+l.qty*l.unitPrice,0)*100)/100;
  if(!Number.isFinite(subtotal)||subtotal<=0||subtotal>999999999999.99)return fail('INVALID',400);
  const inserted=await db.query('INSERT INTO rpm_fmic_quote_requests(request_key,request_hash,customer,items,estimated_subtotal) VALUES($1,$2,$3::jsonb,$4::jsonb,$5) ON CONFLICT(request_key) DO NOTHING RETURNING id::text',[key,hash,JSON.stringify(customer),JSON.stringify(items),subtotal]);
  if(!inserted.rowCount)return (await replay())??fail('CONFLICT',409);
  return NextResponse.json({id:inserted.rows[0].id,subtotal},{status:201,headers});
 }catch(e){console.error('FMIC quote request failed',e instanceof Error?e.name:'unknown');return fail('FAILED',503)}
}
