import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
import {syncOfficeCalendar} from '../../../lib/office-icloud';
import {cleanProduction} from '../../../lib/office-production';
import {warsawInstant} from '../../../lib/office-calendar-events';
import {isValidIdempotencyKey,orderRequestHash} from '../../../lib/order-idempotency';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const response=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const statuses=['Nowe zapytanie','Do wyceny','Oczekuje na decyzję','Oczekuje na zaliczkę','Zaplanowane','W trakcie','Oczekuje na części','Gotowe do odbioru','Zakończone','Anulowane'];
const kinds=['job','note','price','contact'] as const;
let ready:Promise<void>|undefined;
function init(){
 if(!ready)ready=(async()=>{
  const db=getDbPool(),c=await db.connect();
  try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(72662101)');
   await c.query(`CREATE TABLE IF NOT EXISTS rpm_office_clients (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
   );
   CREATE TABLE IF NOT EXISTS rpm_office_entries (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind text NOT NULL CHECK(kind IN ('job','note','price','contact')),
    client_id integer REFERENCES rpm_office_clients(id) ON DELETE RESTRICT,
    data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
   );
   DO $migration$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='rpm_office_entries'::regclass AND conname='rpm_office_entries_kind_check' AND pg_get_constraintdef(oid) NOT LIKE '%contact%') THEN
     ALTER TABLE rpm_office_entries DROP CONSTRAINT rpm_office_entries_kind_check;
     ALTER TABLE rpm_office_entries ADD CONSTRAINT rpm_office_entries_kind_check CHECK(kind IN ('job','note','price','contact'));
    END IF;
   END $migration$;
   CREATE INDEX IF NOT EXISTS rpm_office_entries_client_idx ON rpm_office_entries(client_id);
   CREATE INDEX IF NOT EXISTS rpm_office_entries_kind_idx ON rpm_office_entries(kind);
   CREATE TABLE IF NOT EXISTS rpm_office_quick_receipts (
    request_key uuid PRIMARY KEY, request_hash text NOT NULL CHECK(length(request_hash)=64),
    job_id integer NOT NULL, client_id integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
   );`);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 })().catch(e=>{ready=undefined;throw e});
 return ready;
}
function str(v:unknown,max=5000){if(v===undefined||v===null)return '';if(typeof v!=='string'||v.length>max)throw Error('Nieprawidłowa długość pola');return v.trim()}
function required(v:unknown,max=200){const s=str(v,max);if(!s)throw Error('Uzupełnij wymagane pola');return s}
function date(v:unknown){const s=str(v,10);if(!s)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Nieprawidłowa data');return s}
function calendarTime(v:unknown){const s=str(v,5)||'09:00';if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Nieprawidłowa godzina');return s}
function calendarAlarm(v:unknown){const s=str(v,5)||'15';if(!['none','0','15','60','1440','10080'].includes(s))throw Error('Nieprawidłowe przypomnienie');return s}
function validateSchedule(d:{due?:string;dueTime?:string;followup?:string;followupTime?:string}){if(d.due)warsawInstant(d.due,d.dueTime||'09:00');if(d.followup)warsawInstant(d.followup,d.followupTime||'09:00')}
function amount(v:unknown){const s=str(v,14).replace(',','.');if(!s)return '';if(!/^\d{1,8}(\.\d{1,2})?$/.test(s))throw Error('Nieprawidłowa kwota');return Number(s).toFixed(2)}
function ident(v:unknown){if(typeof v!=='number'||!Number.isInteger(v)||v<1||v>2147483647)throw Error('Nieprawidłowy identyfikator');return v}
function clean(kind:string,d:Record<string,unknown>){
 if(kind==='client')return {name:required(d.name),phone:str(d.phone,80),email:str(d.email,254),source:str(d.source,100),vehicle:str(d.vehicle,300),contact:str(d.contact,500),notes:str(d.notes)};
 if(kind==='job'){const status=required(d.status,80);if(!statuses.includes(status))throw Error('Nieprawidłowy status');return {title:required(d.title),status,vehicle:str(d.vehicle,300),due:date(d.due),dueTime:calendarTime(d.dueTime),dueAlarm:calendarAlarm(d.dueAlarm),followup:date(d.followup),followupTime:calendarTime(d.followupTime),followupAlarm:calendarAlarm(d.followupAlarm),followupDone:d.followupDone==='1'?'1':'0',price:amount(d.price),deposit:amount(d.deposit),notes:str(d.notes),...cleanProduction(d)}}
 if(kind==='contact')return {title:required(d.title),channel:str(d.channel,100),date:required(date(d.date),10),due:date(d.due),dueTime:calendarTime(d.dueTime),dueAlarm:calendarAlarm(d.dueAlarm),done:d.done==='1'?'1':'0',notes:str(d.notes)};
 if(kind==='note')return {title:required(d.title),notes:str(d.notes),due:date(d.due),dueTime:calendarTime(d.dueTime),dueAlarm:calendarAlarm(d.dueAlarm),done:d.done==='1'?'1':'0'};
 if(kind==='price')return {title:required(d.title),category:str(d.category,100),price:amount(d.price),unit:str(d.unit,80),notes:str(d.notes)};
 throw Error('Nieprawidłowy rodzaj wpisu');
}
// Synchronize only after the database write is committed. A CalDAV failure must
// never turn a successfully saved CRM entry into a failed save.
async function syncAfterWrite(kind:string){
 if(kind!=='job'&&kind!=='note'&&kind!=='contact')return undefined;
 try{return await syncOfficeCalendar({waitForLock:true})}catch{return {status:'error',count:0}}
}
// PostgreSQL retains microseconds; JavaScript Date serialization truncates them.
const editVersion="to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS edit_version";
function version(v:unknown){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,23)!==v.slice(0,23))throw Error('Brak aktualnej wersji wpisu. Odśwież formularz.');return v}
export async function GET(){try{await init();const db=getDbPool();const [clients,entries]=await Promise.all([db.query('SELECT id,data,updated_at,'+editVersion+' FROM rpm_office_clients ORDER BY updated_at DESC,id DESC'),db.query('SELECT id,kind,client_id,data,updated_at,'+editVersion+' FROM rpm_office_entries ORDER BY updated_at DESC,id DESC')]);return response({clients:clients.rows,entries:entries.rows})}catch{return response({error:'Nie udało się odczytać RPM OFFICE'},503)}}
export async function POST(request:Request){
 if(!trustedOrigin(request))return response({error:'Niedozwolone pochodzenie'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return response({error:'Wymagany JSON'},415);
 const raw=await boundedAuthBody(request,40000);if(raw===null)return response({error:'Za długi wpis'},413);
 let body;try{body=JSON.parse(raw)}catch{return response({error:'Nieprawidłowe dane'},400)}
 if(body?.action==='job-action'){
  let id:number,patch:Record<string,string>,expected:Record<string,string>,sync=false;
  try{
   id=ident(body.id);const d=body.data,old=body.previous;
   if(!d||typeof d!=='object'||!old||typeof old!=='object')throw Error('Nieprawidłowe dane');
   if(body.operation==='payment'){
    const previous=amount(old.deposit),received=amount(d.received);
    if(!received||Number(received)<=0)throw Error('Podaj dodatnią kwotę wpłaty');
    const total=Math.round(Number(previous||0)*100)+Math.round(Number(received)*100);
    patch={deposit:amount((total/100).toFixed(2))};expected={deposit:str(old.deposit,14),status:required(old.status,80)};
    if(expected.status==='Anulowane')throw Error('Zlecenie jest anulowane');
   }else if(body.operation==='deadline'){
    patch={due:date(d.due),dueTime:calendarTime(d.dueTime),dueAlarm:calendarAlarm(d.dueAlarm)};validateSchedule(patch);
    expected={due:str(old.due,10),dueTime:str(old.dueTime,5),dueAlarm:str(old.dueAlarm,5),status:required(old.status,80)};sync=true;
    if(['Anulowane','Zakończone'].includes(expected.status))throw Error('Zlecenie jest zamknięte');
   }else if(body.operation==='note'){
    const original=str(old.notes),addition=required(d.notes,5000);
    const combined=[original,addition].filter(Boolean).join('\n\n');
    if(combined.length>5000)throw Error('Limit notatek zlecenia. Zapisz osobną notatkę.');
    patch={notes:combined};expected={notes:original};
   }else throw Error('Nieprawidłowa operacja');
  }catch(e){return response({error:e instanceof Error?e.message:'Nieprawidłowe dane'},400)}
  try{
   await init();
   const result=await getDbPool().query("UPDATE rpm_office_entries SET data=data || $1::jsonb,updated_at=now() WHERE id=$2 AND kind='job' AND NOT EXISTS (SELECT 1 FROM jsonb_each_text($3::jsonb) AS e(key,value) WHERE COALESCE(data->>e.key,'')<>e.value) RETURNING id",[JSON.stringify(patch),id,JSON.stringify(expected)]);
   if(!result.rowCount)return response({error:'Zlecenie zmieniło się w międzyczasie. Sprawdź aktualne dane przed ponownym zapisem.'},409);
   return response({id,calendarSync:sync?await syncAfterWrite('job'):undefined});
  }catch{return response({error:'Nie udało się zapisać szybkiej akcji'},503)}
 }
 if(body?.action==='status'){
  let id:number,status:string,previous:string;
  try{id=ident(body.id);status=required(body.status,80);previous=required(body.previous,80);if(!statuses.includes(status)||!statuses.includes(previous))throw Error('Nieprawidłowy status')}catch(e){return response({error:e instanceof Error?e.message:'Nieprawidłowe dane'},400)}
  try{
   await init();
   const result=await getDbPool().query("UPDATE rpm_office_entries SET data=jsonb_set(data,'{status}',to_jsonb($1::text)),updated_at=now() WHERE id=$2 AND kind='job' AND data->>'status'=$3 RETURNING id",[status,id,previous]);
   if(!result.rowCount)return response({error:'Zlecenie zostało zmienione lub usunięte. Odśwież tablicę.'},409);
   return response({id,calendarSync:await syncAfterWrite('job')});
  }catch{return response({error:'Nie udało się zmienić statusu'},503)}
 }
 if(body?.action==='quick'){
  let job:ReturnType<typeof clean>,client:ReturnType<typeof clean>|undefined,clientId:number|null=null,requestKey:string;
  try{
   if(!body.data||typeof body.data!=='object'||Array.isArray(body.data))throw Error('Uzupełnij zlecenie');
   if(!isValidIdempotencyKey(body.requestKey))throw Error('Brak identyfikatora zapisu. Odśwież formularz.');requestKey=body.requestKey.toLowerCase();
   job=clean('job',body.data);validateSchedule(job);
   if(body.clientId!=null)clientId=ident(body.clientId);
   else {if(!body.client||typeof body.client!=='object'||Array.isArray(body.client))throw Error('Uzupełnij klienta');client=clean('client',body.client)}
  }catch(e){return response({error:e instanceof Error?e.message:'Nieprawidłowe dane'},400)}
  try{
   const hash=orderRequestHash({clientId,client:client??null,job});
   await init();const c=await getDbPool().connect();let savedId:number;
   try{
    await c.query('BEGIN');
    // Serialize the same UUID across processes; receipts commit atomically with both inserts.
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended('rpm-office-quick:' || $1::text,0))",[requestKey]);
    const prior=(await c.query('SELECT request_hash,job_id,client_id FROM rpm_office_quick_receipts WHERE request_key=$1',[requestKey])).rows[0];
    if(prior){await c.query('COMMIT');if(prior.request_hash!==hash)return response({error:'Ten zapis został już wykonany z innymi danymi. Sprawdź listę zleceń przed rozpoczęciem nowego.'},409);return response({id:prior.job_id,clientId:prior.client_id,replayed:true})}
    if(clientId===null){const result=await c.query('INSERT INTO rpm_office_clients(data) VALUES($1) RETURNING id',[client]);clientId=result.rows[0].id}
    const result=await c.query("INSERT INTO rpm_office_entries(kind,client_id,data) VALUES('job',$1,$2) RETURNING id",[clientId,job]);
    savedId=result.rows[0].id;
    await c.query('INSERT INTO rpm_office_quick_receipts(request_key,request_hash,job_id,client_id) VALUES($1,$2,$3,$4)',[requestKey,hash,savedId,clientId]);
    await c.query('COMMIT');
   }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
   const calendarSync=await syncAfterWrite('job');
   return response({id:savedId,clientId,calendarSync});
  }catch(e){return response({error:(e as {code?:string})?.code==='23503'?'Klient nie istnieje':'Nie udało się zapisać szybkiego zlecenia'},503)}
 }
 let kind:string,id:number|null,clientId:number|null,data:ReturnType<typeof clean>|undefined,action:string,expectedVersion:string|null=null;
 try{
  if(!body||typeof body!=='object')throw Error('Nieprawidłowe dane');
  kind=body.kind;action=body.action;
  if(kind!=='client'&&!kinds.includes(kind as typeof kinds[number]))throw Error('Nieprawidłowy rodzaj wpisu');
  if(action!=='save'&&action!=='delete')throw Error('Nieprawidłowa operacja');
  id=body.id==null?null:ident(body.id);clientId=action==='save'&&(kind==='job'||kind==='contact')?ident(body.clientId):null;
  if(action==='delete'&&id===null)throw Error('Brak identyfikatora');
  if(id!==null)expectedVersion=version(body.expectedVersion);
  if(action==='save'){if(!body.data||typeof body.data!=='object'||Array.isArray(body.data))throw Error('Nieprawidłowe dane');data=clean(kind,body.data);if(kind==='job'||kind==='note'||kind==='contact')validateSchedule(data)}
 }catch(e){return response({error:e instanceof Error?e.message:'Nieprawidłowe dane'},400)}
 try{
  await init();const db=getDbPool();let result;
  if(kind==='client'){
   if(action==='delete')result=await db.query('DELETE FROM rpm_office_clients WHERE id=$1 AND updated_at=$2::timestamptz RETURNING id',[id,expectedVersion]);
   else if(id===null)result=await db.query('INSERT INTO rpm_office_clients(data) VALUES($1) RETURNING id',[data]);
   else result=await db.query('UPDATE rpm_office_clients SET data=$1,updated_at=clock_timestamp() WHERE id=$2 AND updated_at=$3::timestamptz RETURNING id',[data,id,expectedVersion]);
  }else{
   if(action==='delete')result=await db.query('DELETE FROM rpm_office_entries WHERE id=$1 AND kind=$2 AND updated_at=$3::timestamptz RETURNING id',[id,kind,expectedVersion]);
   else if(id===null)result=await db.query('INSERT INTO rpm_office_entries(kind,client_id,data) VALUES($1,$2,$3) RETURNING id',[kind,clientId,data]);
   else result=await db.query('UPDATE rpm_office_entries SET client_id=$1,data=$2,updated_at=clock_timestamp() WHERE id=$3 AND kind=$4 AND updated_at=$5::timestamptz RETURNING id',[clientId,data,id,kind,expectedVersion]);
  }
  if(!result.rowCount)return response({error:id!==null?'Wpis zmienił się lub został usunięty. Skopiuj niezapisane zmiany i otwórz aktualny formularz.':'Nie znaleziono wpisu'},id!==null?409:404);
  const calendarSync=await syncAfterWrite(kind);
  return response({id:result.rows[0].id,calendarSync});
 }catch(e){if((e as {code?:string})?.code==='23503')return response({error:'Klient nie istnieje lub ma powiązane zlecenia albo kontakty. Najpierw usuń powiązania.'},409);return response({error:'Nie udało się zapisać zmiany'},503)}
}
