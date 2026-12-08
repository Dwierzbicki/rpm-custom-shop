export type VehicleInput={make:string;model:string;engine:string;year:number|null;currentPower:number|null;targetPower:number|null};
export type GarageVehicle=VehicleInput&{id:string};
export const VEHICLE_LIMIT=20;
export const validVehicleId=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export function normalizeVehicle(input:unknown):VehicleInput|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const v=input as Record<string,unknown>;
 const clean=(x:unknown,max:number,required=false)=>{
  if(typeof x!=='string'||x.length>max||/[\u0000-\u001f\u007f]/.test(x))return null;
  const s=x.trim();return required&&!s?null:s;
 };
 const make=clean(v.make,60,true),model=clean(v.model,80,true),engine=clean(v.engine??'',80);
 if(make===null||model===null||engine===null)return null;
 const number=(x:unknown,min:number,max:number)=>x===null||x===undefined?null:typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max?x:undefined;
 const year=number(v.year,1886,new Date().getUTCFullYear()+1),currentPower=number(v.currentPower,1,5000),targetPower=number(v.targetPower,1,5000);
 if(year===undefined||currentPower===undefined||targetPower===undefined)return null;
 return {make,model,engine,year,currentPower,targetPower};
}
