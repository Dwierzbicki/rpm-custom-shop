import {NextResponse} from 'next/server';
import sharp from 'sharp';
import {trustedOrigin,boundedAuthBody} from '../../../../lib/native-auth-security';
import {getDbPool} from '../../../../lib/db';
import {cleanResource,resourceId,photoLimit,photoBytes,photoBudget,materialStatuses} from '../../../../lib/office-job-resources';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
let ready:Promise<void>|undefined;
function init(){
 if(!ready)ready=(async()=>{
  const c=await getDbPool().connect();
  try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(72662101)');
   await c.query(`CREATE TABLE IF NOT EXISTS rpm_office_job_resources (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_id integer NOT NULL REFERENCES rpm_office_entries(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK(kind IN ('material','cost','photo')),
    data jsonb NOT NULL DEFAULT '{}'::jsonb,
    image bytea,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK((kind='photo' AND image IS NOT NULL AND octet_length(image)<=500000) OR (kind<>'photo' AND image IS NULL))
   );CREATE INDEX IF NOT EXISTS rpm_office_resources_job_idx ON rpm_office_job_resources(job_id,id);`);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 })().catch(e=>{ready=undefined;throw e});
 return ready;
}
export async function GET(request:Request){
 let job:number,photo:number|undefined;
 try{const p=new URL(request.url).searchParams;job=resourceId(p.get('job'));if(p.has('photo'))photo=resourceId(p.get('photo'))}catch{return reply({error:'Nieprawidłowe zlecenie'},400)}
 try{
  await init();const db=getDbPool();
  if(photo){
   const r=await db.query("SELECT r.image FROM rpm_office_job_resources r JOIN rpm_office_entries j ON j.id=r.job_id AND j.kind='job' WHERE r.id=$1 AND r.job_id=$2 AND r.kind='photo'",[photo,job]);
   if(!r.rowCount)return reply({error:'Nie znaleziono zdjęcia'},404);
   return new Response(new Uint8Array(r.rows[0].image),{headers:{...headers,'Content-Type':'image/jpeg','Content-Disposition':'inline; filename="rpm-office.jpg"'}});
  }
  const r=await db.query("SELECT r.id,r.kind,r.data,r.created_at FROM rpm_office_job_resources r JOIN rpm_office_entries j ON j.id=r.job_id AND j.kind='job' WHERE r.job_id=$1 ORDER BY r.id DESC",[job]);
  return reply({items:r.rows,photoLimit});
 }catch{return reply({error:'Nie udało się odczytać dokumentacji'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 let job:number;try{job=resourceId(new URL(request.url).searchParams.get('job'))}catch{return reply({error:'Nieprawidłowe zlecenie'},400)}
 const type=(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 let photo:Buffer|undefined,body:Record<string,unknown>={},clean:Record<string,string|number>|undefined,id:number|undefined;
 try{
  if(type==='image/jpeg'){
   const length=Number(request.headers.get('content-length')||0);if(length>2_000_000)return reply({error:'Zdjęcie jest za duże'},413);
   const reader=request.body?.getReader();if(!reader)throw Error('Brak zdjęcia');
   const chunks:Uint8Array[]=[];let total=0;
   for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2_000_000){await reader.cancel();return reply({error:'Zdjęcie jest za duże'},413)}chunks.push(value)}
   const input=Buffer.concat(chunks);if(input[0]!==255||input[1]!==216)throw Error('Wymagany JPEG');
   const img=sharp(input,{limitInputPixels:20_000_000,failOn:'error'}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true});
   photo=await img.clone().jpeg({quality:76,mozjpeg:true}).toBuffer();
   if(photo.length>photoBytes)photo=await img.jpeg({quality:55,mozjpeg:true}).toBuffer();
   if(photo.length>photoBytes)return reply({error:'Nie udało się zmniejszyć zdjęcia'},413);
  }else if(type==='application/json'){
   const raw=await boundedAuthBody(request,4000);if(raw===null)return reply({error:'Za długi wpis'},413);body=JSON.parse(raw);
   if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Nieprawidłowe dane');
   if(body.action==='add')clean=cleanResource(body.kind,body.data);
   else if(body.action==='delete')id=resourceId(body.id);
   else if(body.action==='material-status'){id=resourceId(body.id);if(!materialStatuses.some(s=>s===body.status)||!materialStatuses.some(s=>s===body.previous))throw Error('Nieprawidłowy status')}
   else throw Error('Nieprawidłowa operacja');
  }else return reply({error:'Nieobsługiwany format'},415);
 }catch(e){return reply({error:e instanceof Error&&type==='application/json'?e.message:'Nieprawidłowe zdjęcie lub dane'},400)}
 try{
  await init();const c=await getDbPool().connect();
  try{
   await c.query('BEGIN');
   const j=await c.query("SELECT id FROM rpm_office_entries WHERE id=$1 AND kind='job' FOR UPDATE",[job]);
   if(!j.rowCount){await c.query('ROLLBACK');return reply({error:'Zlecenie nie istnieje'},404)}
   let result;
   if(photo){
    await c.query('SELECT pg_advisory_xact_lock(72662103)');
    const limits=await c.query("SELECT count(*) FILTER(WHERE job_id=$1)::integer AS count,COALESCE(sum(octet_length(image)),0)::bigint AS bytes FROM rpm_office_job_resources WHERE kind='photo'",[job]);
    if(Number(limits.rows[0].count)>=photoLimit||Number(limits.rows[0].bytes)+photo.length>photoBudget){await c.query('ROLLBACK');return reply({error:'Osiągnięto limit miejsca na zdjęcia. Usuń niepotrzebne zdjęcie.'},409)}
    result=await c.query("INSERT INTO rpm_office_job_resources(job_id,kind,image) VALUES($1,'photo',$2) RETURNING id",[job,photo]);
   }else if(body.action==='add'){
    const count=await c.query("SELECT count(*)::integer AS count FROM rpm_office_job_resources WHERE job_id=$1 AND kind=$2",[job,body.kind]);
    if(Number(count.rows[0].count)>=200){await c.query('ROLLBACK');return reply({error:'Osiągnięto limit wpisów dla zlecenia'},409)}
    result=await c.query('INSERT INTO rpm_office_job_resources(job_id,kind,data) VALUES($1,$2,$3) RETURNING id',[job,body.kind,clean]);
   }else if(body.action==='delete')result=await c.query('DELETE FROM rpm_office_job_resources WHERE id=$1 AND job_id=$2 RETURNING id',[id,job]);
   else result=await c.query("UPDATE rpm_office_job_resources SET data=jsonb_set(data,'{status}',to_jsonb($1::text)) WHERE id=$2 AND job_id=$3 AND kind='material' AND data->>'status'=$4 RETURNING id",[body.status,id,job,body.previous]);
   if(!result.rowCount){await c.query('ROLLBACK');return reply({error:'Wpis zmienił się lub został usunięty. Odśwież kartę.'},409)}
   await c.query('COMMIT');return reply({id:result.rows[0].id});
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch{return reply({error:'Nie udało się zapisać dokumentacji'},503)}
}
