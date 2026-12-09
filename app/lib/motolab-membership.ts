export const MOTOLAB_PLANS=['free','pro','business'] as const;
export type MotoLabPlan=typeof MOTOLAB_PLANS[number];
export const MOTOLAB_PLAN_LABELS:Record<MotoLabPlan,string>={free:'Free',pro:'PRO',business:'Business'};
export type MotoLabMembership={plan:MotoLabPlan;effectivePlan:MotoLabPlan;expiresAt:string|null;version:string|null;changedAt:string|null;expired:boolean};
export type MotoLabGrantInput={customerId:string;plan:MotoLabPlan;days:number;expectedVersion:string|null};
export type MotoLabGrantEvent={version:string;plan:MotoLabPlan;expiresAt:string|null;changedAt:string};
export function validMotoLabId(value:unknown):value is string{
 return typeof value==='string'&&value===value.trim()&&/^[1-9][0-9]{0,18}$/.test(value)&&(value.length<19||value<='9223372036854775807');
}
export function parseMotoLabGrant(value:unknown):MotoLabGrantInput|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,{customerId,plan,days,expectedVersion}=v;
 if(!validMotoLabId(customerId)||!MOTOLAB_PLANS.includes(plan as MotoLabPlan)||typeof days!=='number'||!Number.isInteger(days)||(plan==='free'?days!==0:days<1||days>366)||(expectedVersion!==null&&!validMotoLabId(expectedVersion)))return null;
 return {customerId,plan:plan as MotoLabPlan,days,expectedVersion};
}
export function effectiveMotoLabPlan(plan:MotoLabPlan,expiresAt:string|null,now=Date.now()):MotoLabPlan{
 if(plan==='free')return 'free';
 const expiry=expiresAt===null?NaN:Date.parse(expiresAt);
 return Number.isFinite(expiry)&&expiry>now?plan:'free';
}
