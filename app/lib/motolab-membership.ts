// Single-access product. The durations and gross PLN amounts are the proposed launch offer.
// No checkout or public billing is enabled by this configuration.
export const MOTOLAB_ACCESS_OFFERS=[{days:30,grossMinor:3999},{days:365,grossMinor:29999}] as const;
export type MotoLabAccessStatus='inactive'|'active'|'expired'|'revoked';
export const MOTOLAB_ACCESS_LABELS:Record<MotoLabAccessStatus,string>={inactive:'Nieprzyznany',active:'Aktywny',expired:'Wygasł',revoked:'Cofnięty'};
export type MotoLabMembership={status:MotoLabAccessStatus;expiresAt:string|null;version:string|null;changedAt:string|null};
export type MotoLabGrantInput={customerId:string;action:'extend'|'revoke';days:number;expectedVersion:string|null};
export type MotoLabGrantEvent={version:string;action:'extend'|'revoke';days:number;expiresAt:string|null;changedAt:string};
export function validMotoLabId(value:unknown):value is string{
 return typeof value==='string'&&value===value.trim()&&/^[1-9][0-9]{0,18}$/.test(value)&&(value.length<19||value<='9223372036854775807');
}
export function parseMotoLabGrant(value:unknown):MotoLabGrantInput|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,{customerId,action,days,expectedVersion}=v;
 if(!validMotoLabId(customerId)||(action!=='extend'&&action!=='revoke')||typeof days!=='number'||!Number.isInteger(days)||(action==='revoke'?days!==0:days<1||days>366)||(expectedVersion!==null&&!validMotoLabId(expectedVersion)))return null;
 return {customerId,action,days,expectedVersion};
}
