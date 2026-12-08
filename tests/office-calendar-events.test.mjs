import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../app/lib/office-calendar-events.ts',import.meta.url),'utf8');
const exports={};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Buffer,require(name){if(name==='node:crypto')return {createHash};throw Error(name)}});
const {officeEvents,warsawInstant,calendarObject,calendarProperty,eventHash}=exports;
const updated_at='2026-11-30T12:00:00Z';
test('calendar sync includes active due dates and followups, not completed or pricing records',()=>{
 const rows=[{id:1,kind:'job',updated_at,data:{title:'M54',status:'W trakcie',due:'2026-12-20',followup:'2026-12-19'}},{id:2,kind:'job',updated_at,data:{title:'Done',status:'Zakończone',due:'2026-12-20'}},{id:3,kind:'note',updated_at,data:{title:'Materiały',due:'2026-12-18',done:'1'}},{id:4,kind:'contact',updated_at,data:{title:'Telefon',due:'2026-12-18',dueTime:'16:00',dueAlarm:'60'}},{id:5,kind:'price',updated_at,data:{title:'Cennik',due:'2026-12-20'}}];
 const events=officeEvents(rows);assert.deepEqual(Array.from(events,e=>e.key),['1-due','1-followup','4-due']);assert.equal(events[0].time,'09:00');assert.equal(events[2].time,'16:00');assert.equal(events[2].alarm,'60');
});
test('Warsaw local time converts to correct UTC for winter and summer',()=>{
 assert.equal(warsawInstant('2026-12-20','09:00').toISOString(),'2026-12-20T08:00:00.000Z');
 assert.equal(warsawInstant('2026-07-20','09:00').toISOString(),'2026-07-20T07:00:00.000Z');
 assert.throws(()=>warsawInstant('2026-03-29','02:30'));
});
test('iCalendar encodes alarm, escapes injection, folds UTF8 and keeps private data out',()=>{
 const e={key:'1-due',title:'Kolektor, M54;\r\nATTENDEE:nie '+('ą'.repeat(60)),date:'2026-12-20',time:'09:00',alarm:'15',updated:updated_at};
 const ics=calendarObject(e,'rpm-test@rpmcustom.pl',2);
 assert.ok(ics.includes('DTSTART:20261220T080000Z'));assert.ok(ics.includes('TRIGGER:-PT15M'));assert.ok(ics.includes('CLASS:PRIVATE'));assert.ok(!ics.includes('\r\nATTENDEE:'));
 assert.equal(calendarProperty(ics,'UID'),'rpm-test@rpmcustom.pl');assert.equal(calendarProperty(ics,'X-RPM-HASH'),eventHash(e));assert.ok(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75));assert.ok(!calendarObject({...e,alarm:'none'},'rpm-test@rpmcustom.pl',0).includes('VALARM'));
});

test('Warsaw DST boundaries reject ambiguous and nonexistent local time, not neighboring hours',()=>{for(const [spring,fall,prior] of [['2026-03-29','2026-10-25','2026-10-24'],['2027-03-28','2027-10-31','2027-10-30']]){assert.throws(()=>warsawInstant(spring,'02:30'),/nie istnieje/);assert.throws(()=>warsawInstant(fall,'02:30'),/dwukrotnie/);assert.equal(warsawInstant(fall,'01:30').toISOString(),prior+'T23:30:00.000Z');assert.equal(warsawInstant(fall,'03:30').toISOString(),fall+'T02:30:00.000Z');assert.equal(warsawInstant(spring,'01:30').toISOString(),spring+'T00:30:00.000Z');assert.equal(warsawInstant(spring,'03:30').toISOString(),spring+'T01:30:00.000Z')}for(const [d,h] of [['2026-02-31','09:00'],['2026-12-01','24:00'],['2026-12-01','9:00']])assert.throws(()=>warsawInstant(d,h));});
