import {randomUUID} from 'node:crypto';
import {createDAVClient} from 'tsdav';
import {getDbPool} from './db';
import {officeEvents,calendarObject,calendarProperty,eventHash,type OfficeEntry} from './office-calendar-events';

export const iCloudConfigured=()=>Boolean(process.env.RPM_ICLOUD_EMAIL?.trim()&&process.env.RPM_ICLOUD_APP_PASSWORD?.trim());
const calendarName='RPM OFFICE';
function appleUrl(value:string|URL|Request){
 const url=new URL(typeof value==='string'?value:value instanceof URL?value.href:value.url);
 if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||!/^([a-z0-9-]+-)?caldav\.icloud\.com$/i.test(url.hostname))throw Error('Niedozwolony adres CalDAV');
 return url;
}
export async function syncOfficeCalendar({waitForLock=false}:{waitForLock?:boolean}={}){
 if(!iCloudConfigured())return {status:'disabled',count:0};
 const db=getDbPool(),connection=await db.connect();
 let locked=false;
 try{
  const lockDeadline=Date.now()+(waitForLock?8000:0);
  do{
   const lock=await connection.query('SELECT pg_try_advisory_lock(72662102) AS locked');locked=lock.rows[0].locked;
   if(locked)break;
   if(Date.now()>=lockDeadline)return {status:'busy',count:0};
   await new Promise(resolve=>setTimeout(resolve,250));
  }while(!locked);
  await connection.query('CREATE TABLE IF NOT EXISTS rpm_office_calendar_identity (id integer PRIMARY KEY CHECK(id=1), namespace uuid NOT NULL)');
  await connection.query('INSERT INTO rpm_office_calendar_identity(id,namespace) VALUES(1,$1) ON CONFLICT(id) DO NOTHING',[randomUUID()]);
  const id=await connection.query('SELECT namespace FROM rpm_office_calendar_identity WHERE id=1');
  const prefix='rpm-office-'+id.rows[0].namespace+'-';
  const rows=await connection.query('SELECT id,kind,data,updated_at FROM rpm_office_entries WHERE kind IN ($1,$2,$3)',['job','note','contact']);
  let desired:ReturnType<typeof officeEvents>;
  try{
   desired=officeEvents(rows.rows as OfficeEntry[]);
   // Validate every event before any external write (including unchanged hashes).
   for(const e of desired)calendarObject(e,prefix+e.key+'@rpmcustom.pl',0);
  }catch{return {status:'invalid_schedule',count:0}}
  const end=Date.now()+45000;
  const transport:typeof fetch=async(input,init)=>{
   const url=appleUrl(input);const remaining=end-Date.now();
   if(remaining<=0)throw Error('Przekroczono czas synchronizacji');
   const signal=AbortSignal.timeout(Math.min(remaining,12000));
   return fetch(url,{...init,redirect:'manual',signal});
  };
  const client=await createDAVClient({serverUrl:'https://caldav.icloud.com',credentials:{username:process.env.RPM_ICLOUD_EMAIL!.trim(),password:process.env.RPM_ICLOUD_APP_PASSWORD!.trim()},authMethod:'Basic',defaultAccountType:'caldav',fetch:transport});
  const calendars=(await client.fetchCalendars()).filter(c=>c.displayName===calendarName);
  if(calendars.length!==1)return {status:'calendar_missing',count:0};
  const calendar=calendars[0],root=appleUrl(calendar.url);
  const basePath=root.pathname.replace(/\/?$/,'/');
  const objects=await client.fetchCalendarObjects({calendar});
  const existing=new Map<string,(typeof objects)[number]>();
  for(const object of objects){
   if(typeof object.data!=='string')continue;
   const uid=calendarProperty(object.data,'UID');
   if(!uid?.startsWith(prefix)||!uid.endsWith('@rpmcustom.pl'))continue;
   const url=appleUrl(object.url);
   if(url.origin!==root.origin||!url.pathname.startsWith(basePath)||url.pathname.slice(basePath.length).includes('/'))throw Error('Nieprawidłowy adres wydarzenia');
   if(existing.has(uid))throw Error('Zduplikowany identyfikator wydarzenia');
   existing.set(uid,object);
  }
  // Preflight ETags for all modifications/deletions before changing Apple data.
  const desiredUids=new Map(desired.map(e=>[prefix+e.key+'@rpmcustom.pl',e]));
  for(const [uid,object] of existing){const e=desiredUids.get(uid);if((!e||calendarProperty(object.data as string,'X-RPM-HASH')!==eventHash(e))&&!object.etag)throw Error('Brak ETag przy zmianie wydarzenia')}
  let count=0;
  for(const e of desired){
   const uid=prefix+e.key+'@rpmcustom.pl',previous=existing.get(uid);
   existing.delete(uid);
   if(previous&&calendarProperty(previous.data as string,'X-RPM-HASH')===eventHash(e)){count++;continue}
   const seq=previous?Number(calendarProperty(previous.data as string,'SEQUENCE')||0):0;
   const body=calendarObject(e,uid,previous&&Number.isSafeInteger(seq)&&seq>=0?seq+1:0);
   if(previous&&!previous.etag)throw Error('Brak ETag przy aktualizacji');
   const response=previous?await client.updateCalendarObject({calendarObject:{...previous,data:body}}):await client.createCalendarObject({calendar,filename:prefix+e.key+'.ics',iCalString:body,headers:{'If-None-Match':'*'}});
   if(!response.ok)throw Error('Błąd zapisu kalendarza');
   count++;
  }
  // Never delete events created directly in Apple Calendar, even in this calendar.
  for(const object of existing.values()){
   if(!object.etag)throw Error('Brak ETag przy usuwaniu');
   const response=await client.deleteCalendarObject({calendarObject:object});
   if(!response.ok&&response.status!==404)throw Error('Błąd usuwania wydarzenia');
  }
  return {status:'synced',count};
 }finally{if(locked)try{await connection.query('SELECT pg_advisory_unlock(72662102)')}catch{connection.release(true);return {status:'error',count:0}}connection.release()}
}
