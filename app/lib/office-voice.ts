export type VoiceDraft={kind:'note'|'job'|'contact';title:string;notes:string;client:string;vehicle:string;price:string;due:string;dueTime:string;followup:string;followupTime:string;questions:string[]};
const fields=['title','notes','client','vehicle','price','due','dueTime','followup','followupTime'] as const;
export const voiceSchema={type:'object',additionalProperties:false,properties:{kind:{type:'string',enum:['note','job','contact']},...Object.fromEntries(fields.map(k=>[k,{type:'string'}])),questions:{type:'array',items:{type:'string'}}},required:['kind',...fields,'questions']};
const text=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):'';
const date=(v:unknown)=>{const s=text(v,20);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:''};
const time=(v:unknown)=>{const s=text(v,20);return /^([01]\d|2[0-3]):[0-5]\d$/.test(s)?s:''};
export function rawVoiceDraft(raw:string):VoiceDraft{return {kind:'note',title:raw.trim().split(/\n|[.!?](?:\s|$)/)[0].slice(0,100)||'Notatka głosowa',notes:raw.trim().slice(0,5000),client:'',vehicle:'',price:'',due:'',dueTime:'',followup:'',followupTime:'',questions:[]}}
export function cleanVoiceDraft(value:unknown,raw:string):VoiceDraft{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Nieprawidłowa odpowiedź AI');
 const v=value as Record<string,unknown>,base=rawVoiceDraft(raw);
 const kind=v.kind==='job'||v.kind==='contact'?v.kind:'note';
 const price=text(v.price,20).replace(',','.');
 // Payment is never inferred or written here; the user can record actual payments in the normal form.
 return {kind,title:text(v.title,200)||base.title,notes:text(v.notes,5000)||base.notes,client:text(v.client,200),vehicle:text(v.vehicle,300),price:/^\d{1,8}(\.\d{1,2})?$/.test(price)?price:'',due:date(v.due),dueTime:time(v.dueTime),followup:date(v.followup),followupTime:time(v.followupTime),questions:Array.isArray(v.questions)?v.questions.filter(q=>typeof q==='string').slice(0,6).map(q=>text(q,200)).filter(Boolean):[]};
}
export function warsawReference(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)}

/** Keep the original dictated text, even when AI paraphrases or omits details. */
export function voiceNotesForSave(draft:VoiceDraft,raw:string){
 const original=raw.trim().slice(0,4000);
 const summary=[draft.kind==='contact'&&draft.client?'Klient: '+draft.client:'',draft.notes.trim()].filter(Boolean).join('\n');
 if(summary===original)return original;
 const suffix='\n\nOryginalna wypowiedź:\n'+original;
 return summary.slice(0,Math.max(0,5000-suffix.length))+suffix;
}
