export const reviewStates={pending:'Do weryfikacji',approved:'Dopuszczony technicznie',rejected:'Odrzucony'} as const;
export type ReviewState=keyof typeof reviewStates;
export type ReviewTechnical={engine:string;turbo:string;ar:number|null;fuel:string;ecu:string;compressionRatio:number|null;internals:string};
export type ReviewRow={jobId:string;state:ReviewState;technical:ReviewTechnical;powerPs:number;torqueNm:number;basis:'crank'|'wheel';boostBar:number|null;powerRpm:number|null;torqueRpm:number|null;hasChart:boolean;hasCsv:boolean;inconsistentPoints:number|null;permissionAt:string;permissionBasis:string;permissionRef:string;permissionVersion:string;sourceRevision:number;withdrawnAt:string|null;reviewedAt:string|null;reason:string};
export type ReviewFilters={page:number;state:string;engine:string;turbo:string;fuel:string;basis:string;ar:number|null;minPower:number|null;maxPower:number|null;minTorque:number|null;maxTorque:number|null;minBoost:number|null;maxBoost:number|null};
export function normalizeReviewTechnical(raw:unknown):ReviewTechnical|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,clean=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f@<>]/.test(v)?v.trim():null;
 const engine=clean(x.engine,80),turbo=clean(x.turbo,120),fuel=clean(x.fuel,80),ecu=clean(x.ecu??'',100),internals=clean(x.internals??'',200);
 if(!engine||!turbo||!fuel||ecu===null||internals===null)return null;
 const num=(v:unknown,min:number,max:number)=>v===null||v===undefined?null:typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:undefined;
 const ar=num(x.ar,.1,3),compressionRatio=num(x.compressionRatio,4,20);if(ar===undefined||compressionRatio===undefined)return null;
 return {engine,turbo,fuel,ecu,internals,ar,compressionRatio};
}
export function normalizeReviewFilters(p:URLSearchParams):ReviewFilters|null{
 const page=Number(p.get('page')??'1'),state=p.get('state')??'',basis=p.get('basis')??'';
 if(!Number.isInteger(page)||page<1||page>100000||state&&!Object.hasOwn(reviewStates,state)||basis&&!['crank','wheel'].includes(basis))return null;
 const engine=(p.get('engine')??'').trim(),turbo=(p.get('turbo')??'').trim(),fuel=(p.get('fuel')??'').trim();
 if([engine,turbo,fuel].some(s=>s.length>120||/[\u0000-\u001f\u007f]/.test(s)))return null;
 const n=(key:string,min:number,max:number)=>{const s=p.get(key);if(!s)return null;if(!/^\d+(?:\.\d+)?$/.test(s))return undefined;const v=Number(s);return v>=min&&v<=max?v:undefined};
 const ar=n('ar',.1,3),minPower=n('minPower',0,3000),maxPower=n('maxPower',0,3000),minTorque=n('minTorque',0,5000),maxTorque=n('maxTorque',0,5000),minBoost=n('minBoost',0,10),maxBoost=n('maxBoost',0,10);
 if(ar===undefined||minPower===undefined||maxPower===undefined||minTorque===undefined||maxTorque===undefined||minBoost===undefined||maxBoost===undefined)return null;
 if(minPower!==null&&maxPower!==null&&minPower>maxPower||minTorque!==null&&maxTorque!==null&&minTorque>maxTorque||minBoost!==null&&maxBoost!==null&&minBoost>maxBoost)return null;
 return {page,state,basis,engine,turbo,fuel,ar,minPower,maxPower,minTorque,maxTorque,minBoost,maxBoost};
}
export function canApproveReview(row:Pick<ReviewRow,'hasChart'|'hasCsv'|'inconsistentPoints'>){return (row.hasChart||row.hasCsv)&&(row.inconsistentPoints===null||row.inconsistentPoints===0)}

export type ReviewPermission={basis:'consent'|'other';ref:string;version:'internal-technical-v1'};
export function normalizeReviewPermission(raw:unknown):ReviewPermission|null{if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const p=raw as Record<string,unknown>;if(p.basis!=='consent'&&p.basis!=='other'||typeof p.ref!=='string'||p.ref.trim().length<3||p.ref.length>160||! /^[A-Za-z0-9._:/ -]+$/.test(p.ref))return null;return {basis:p.basis,ref:p.ref.trim(),version:'internal-technical-v1'}}
