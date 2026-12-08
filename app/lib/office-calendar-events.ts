import {createHash} from 'node:crypto';

export type OfficeEntry={id:number;kind:string;data:Record<string,string>;updated_at:string|Date};
export type CalendarEvent={key:string;title:string;date:string;time:string;alarm:string;updated:string};
export const alarmOptions=['none','0','15','60','1440','10080'] as const;
export function calendarTime(value:unknown){
 if(value==null||value==='')return '09:00';
 if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error('Nieprawidłowa godzina');
 return value;
}
export function calendarAlarm(value:unknown){
 if(value==null||value==='')return '15';
 if(typeof value!=='string'||!(alarmOptions as readonly string[]).includes(value))throw Error('Nieprawidłowe przypomnienie');
 return value;
}
export function officeEvents(entries:OfficeEntry[]):CalendarEvent[]{
 return entries.flatMap(row=>{
  const d=row.data,updated=new Date(row.updated_at).toISOString();
  const event=(slot:string,label:string,date:string,time?:string,alarm?:string):CalendarEvent[]=>date?[{key:row.id+'-'+slot,title:label+': '+d.title,date,time:calendarTime(time),alarm:calendarAlarm(alarm),updated}]:[];
  if(row.kind==='job'&&!['Zakończone','Anulowane'].includes(d.status))return [...event('due','Realizacja',d.due,d.dueTime,d.dueAlarm),...(d.followupDone==='1'?[]:event('followup','Kontakt',d.followup,d.followupTime,d.followupAlarm))];
  if((row.kind==='note'||row.kind==='contact')&&d.done!=='1')return event('due',row.kind==='note'?'Notatka':'Kontakt',d.due,d.dueTime,d.dueAlarm);
  return [];
 });
}
const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function warsawInstant(date:string,time:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Nieprawidłowa data lub godzina');
 const target=Date.parse(date+'T'+time+':00Z');
 if(!Number.isFinite(target)||new Date(target).toISOString().slice(0,16)!==date+'T'+time)throw Error('Nieprawidłowa data');
 // Discover the actual offsets around the requested day rather than assuming
 // a fixed UTC+1/UTC+2. Verify each candidate by a local-time round trip.
 const localMillis=(ms:number)=>{const parts=Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));return Date.parse(parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute+':'+parts.second+'Z')};
 const offsets=new Set([-36,-12,0,12,36].map(h=>{const sample=target+h*3600000;return localMillis(sample)-sample}));
 const matches=[...offsets].filter(Number.isFinite).map(offset=>target-offset).filter(ms=>localMillis(ms)===target);
 if(matches.length===1)return new Date(matches[0]);
 if(matches.length>1)throw Error('Wybrana godzina występuje dwukrotnie w strefie Europe/Warsaw (zmiana czasu). Wybierz inną godzinę.');
 throw Error('Wybrana godzina nie istnieje w strefie Europe/Warsaw (zmiana czasu). Wybierz inną godzinę.');
}
const stamp=(d:Date)=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
function fold(line:string){let out='',bytes=0;for(const ch of line){const n=Buffer.byteLength(ch);if(bytes+n>75){out+='\r\n ';bytes=1}out+=ch;bytes+=n}return out}
export function eventHash(e:CalendarEvent){return createHash('sha256').update(JSON.stringify([e.title,e.date,e.time,e.alarm])).digest('hex')}
export function calendarObject(e:CalendarEvent,uid:string,sequence:number){
 const start=warsawInstant(e.date,e.time);
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RPM Custom//RPM OFFICE//PL','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+stamp(new Date(e.updated)),'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(start.getTime()+30*60000)),'SEQUENCE:'+sequence,'SUMMARY:'+esc(e.title),'X-RPM-HASH:'+eventHash(e),'STATUS:CONFIRMED','TRANSP:OPAQUE','CLASS:PRIVATE'];
 if(e.alarm!=='none')lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+(e.alarm==='0'?'PT0M':'-PT'+e.alarm+'M'),'DESCRIPTION:'+esc(e.title),'END:VALARM');
 lines.push('END:VEVENT','END:VCALENDAR');
 return lines.map(fold).join('\r\n')+'\r\n';
}
export function calendarProperty(data:string,name:string){const unfolded=data.replace(/\r?\n[ \t]/g,'');const line=unfolded.split(/\r?\n/).find(s=>s.startsWith(name+':'));return line?.slice(name.length+1)}
