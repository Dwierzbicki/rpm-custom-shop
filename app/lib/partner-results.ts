import {normalizeGarageDyno,type GarageDynoInput} from './garage-dyno';
export const MAX_PARTNER_CHART_BYTES=2*1024*1024;
export type PartnerResultInput={run:GarageDynoInput;shareWithCustomer:boolean;chartBase64:string|null};
export type PartnerResult={run:GarageDynoInput;createdAt:string;hasChart:boolean;shared:boolean;runId:string|null};
export function normalizePartnerResult(raw:unknown):PartnerResultInput|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,run=normalizeGarageDyno(x.run);
 if(!run||x.reviewed!==true||typeof x.shareWithCustomer!=='boolean')return null;
 const chart=x.chartBase64??null;
 if(chart!==null&&(typeof chart!=='string'||chart.length>Math.ceil(MAX_PARTNER_CHART_BYTES/3)*4||chart.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(chart)))return null;
 if(x.shareWithCustomer&&x.setupConfirmed!==true)return null;
 return {run,shareWithCustomer:x.shareWithCustomer,chartBase64:chart};
}
