import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {boundedAuthBody,trustedOrigin} from '../../../../../lib/native-auth-security';
import {revision} from '../../../../../lib/fmic-draft-batch';

const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 const raw=await boundedAuthBody(request,1024);
 let action;
 try{action=JSON.parse(raw||'{}')?.action}catch{return reply({error:'Błędny JSON.'},400)}
 if(action!=='preview'&&action!=='save-46-v1')return reply({error:'Sprawdź operację.'},400);
 const db=getDbPool();
 const match=`FROM jsonb_to_recordset($1::jsonb) AS b(sku text,name text,mpn text,ean text,previous text,body text)
  JOIN rpm_fmic_catalog c ON c.sku=b.sku AND c.name=b.name AND c.data->>'mpn'=b.mpn AND c.data->>'ean'=b.ean
  WHERE c.available AND c.data->>'feed_missing' IS DISTINCT FROM 'true'
  AND d.sku=b.sku AND d.published=false AND d.intelligence IS NULL AND d.description=b.previous`;
 const args=[JSON.stringify(revision)];
 try{
  if(action==='preview'){
   const result=await db.query('SELECT b.sku FROM rpm_fmic_product_descriptions d, '+match.slice(5),args);
   return reply({matched:result.rowCount,total:revision.length});
  }
  const client=await db.connect();
  try{
   await client.query('BEGIN');
   const result=await client.query('UPDATE rpm_fmic_product_descriptions d SET description=b.body,updated_at=now() '+match,args);
   if(result.rowCount!==46||revision.length!==46){
    await client.query('ROLLBACK');
    return reply({error:'Zmieniono dane lub zapisano już tę paczkę. Nie nadpisano szkiców.'},409);
   }
   await client.query('COMMIT');
   return reply({saved:result.rowCount});
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
 }catch{return reply({error:'Nie udało się potwierdzić operacji na szkicach.'},503)}
}
