export const partnerServices={dyno:'Pomiar na hamowni',tuning:'Strojenie ECU',package:'Strojenie + hamownia',diagnostics:'Diagnostyka / konsultacja'} as const;
export const partnerStatuses={draft:'Szkic',ready:'Gotowe do przekazania',sent:'Przekazane',scheduled:'Termin ustalony',completed:'Zrealizowane',cancelled:'Anulowane'} as const;
export type PartnerService=keyof typeof partnerServices;
export type PartnerStatus=keyof typeof partnerStatuses;
export type PartnerJobInput={partner:string;service:PartnerService;vehicle:string;engine:string;setupVersion:string;technical:string;scope:string;targetPower:number|null;appointment:string|null;internalNotes:string};
export type PartnerJob=PartnerJobInput&{id:string;setupId:string|null;status:PartnerStatus;createdAt:string};
export type PartnerPrint=Omit<PartnerJob,'setupId'|'status'|'internalNotes'>;
export function normalizePartnerJob(raw:unknown):PartnerJobInput|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 const clean=(v:unknown,max:number,multi=false)=>typeof v==='string'&&v.length<=max&&!(multi?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(v)?v.trim():null;
 const partner=clean(x.partner,100),vehicle=clean(x.vehicle,160),engine=clean(x.engine,100),setupVersion=clean(x.setupVersion??'',120),technical=clean(x.technical??'',5000,true),scope=clean(x.scope,2000,true),internalNotes=clean(x.internalNotes??'',2000,true);
 if(!partner||!vehicle||!engine||!scope||setupVersion===null||technical===null||internalNotes===null||typeof x.service!=='string'||!Object.hasOwn(partnerServices,x.service))return null;
 const power=x.targetPower??null;if(power!==null&&(typeof power!=='number'||!Number.isInteger(power)||power<1||power>3000))return null;
 const appointment=x.appointment??null;
 if(appointment!==null&&(typeof appointment!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(appointment)||!Number.isFinite(Date.parse(appointment))||new Date(appointment).toISOString().slice(0,10)!==appointment))return null;
 return {partner,vehicle,engine,setupVersion,technical,scope,internalNotes,service:x.service as PartnerService,targetPower:power,appointment};
}
export function partnerPrint(job:PartnerJob):PartnerPrint{
 const {id,createdAt,partner,service,vehicle,engine,setupVersion,technical,scope,targetPower,appointment}=job;
 return {id,createdAt,partner,service,vehicle,engine,setupVersion,technical,scope,targetPower,appointment};
}
export function validPartnerJobId(v:unknown):v is string{return typeof v==='string'&&/^[1-9][0-9]{0,17}$/.test(v)}

export function nextPartnerStatuses(status:PartnerStatus,service:PartnerService):PartnerStatus[]{switch(status){case 'draft':return ['ready','cancelled'];case 'ready':return ['draft','sent','cancelled'];case 'sent':return ['scheduled','cancelled',...(service==='diagnostics'||service==='tuning'?['completed' as const]:[])];case 'scheduled':return ['cancelled',...(service==='diagnostics'||service==='tuning'?['completed' as const]:[])];default:return []}}
export function validPartnerAppointment(v:unknown):v is string|null{return v===null||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
