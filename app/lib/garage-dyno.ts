import {parseDynoCsv,analyseDyno,type DynoMeasurement} from './motolab-dyno';
export const DYNO_RUN_LIMIT=10;
export type GarageDynoInput={title:string;basis:'crank'|'wheel';powerPs:number;torqueNm:number;powerRpm:number|null;torqueRpm:number|null;boostBar:number|null;fuel:string;dyno:string;correction:string;measurement:DynoMeasurement|null;inconsistentPoints:number|null};
export type GarageDynoRun=GarageDynoInput&{id:string;setupId:string;createdAt:string;provenance?:'partner-reported'};
export type GarageDynoSummary=Omit<GarageDynoRun,'measurement'>&{source:'csv'|'declared'};
export function normalizeGarageDyno(input:unknown):GarageDynoInput|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const v=input as Record<string,unknown>,clean=(x:unknown,max:number)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x)?x.trim():null;
 const title=clean(v.title,80),fuel=clean(v.fuel??'',100),dyno=clean(v.dyno??'',120),correction=clean(v.correction??'',80);
 if(!title||fuel===null||dyno===null||correction===null||(v.basis!=='crank'&&v.basis!=='wheel'))return null;
 const num=(x:unknown,min:number,max:number,integer=false)=>x===null||x===undefined?null:typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max&&(!integer||Number.isInteger(x))?x:undefined;
 const boostBar=num(v.boostBar,0,10);if(boostBar===undefined)return null;
 let powerPs,torqueNm,powerRpm,torqueRpm,measurement:DynoMeasurement|null=null,inconsistentPoints:number|null=null;
 if(v.source==='csv'){
  if(typeof v.csv!=='string')return null;
  try{measurement=parseDynoCsv(v.csv)}catch{return null}
  const a=analyseDyno(measurement);if(!a||a.powerPeak.powerPs<=0||a.torquePeak.torqueNm<=0)return null;
  powerPs=a.powerPeak.powerPs;torqueNm=a.torquePeak.torqueNm;powerRpm=a.powerPeak.rpm;torqueRpm=a.torquePeak.rpm;inconsistentPoints=a.inconsistentPoints;
 }else if(v.source==='declared'){
  powerPs=num(v.powerPs,1,3000);torqueNm=num(v.torqueNm,1,5000);powerRpm=num(v.powerRpm,500,15000,true);torqueRpm=num(v.torqueRpm,500,15000,true);
  if(!powerPs||!torqueNm||powerRpm===undefined||torqueRpm===undefined)return null;
 }else return null;
 return {title,basis:v.basis,powerPs,torqueNm,powerRpm,torqueRpm,boostBar,fuel,dyno,correction,measurement,inconsistentPoints};
}
