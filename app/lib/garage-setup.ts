export const SETUP_LIMIT=10;
export const SETUP_PART_LIMIT=12;
export const setupFields=[['engine','Kod silnika'],['internals','Dół silnika / tłoki / korbowody'],['head','Głowica / wałki'],['turbo','Turbosprężarka / A/R'],['wastegate','Wastegate'],['fuel','Paliwo'],['fuelSystem','Układ paliwowy'],['intake','Dolot / intercooler'],['exhaust','Kolektor / wydech'],['ecu','Sterownik ECU']] as const;
export type SetupField=typeof setupFields[number][0];
export type SetupInput={title:string;fields:Record<SetupField,string>;boostBar:number|null;compressionRatio:number|null;partKeys:string[]};
export type SetupPart={key:string;sku:string;name:string;qty:number;options:Record<string,string>;supplier:boolean};
export type GarageSetup=Omit<SetupInput,'partKeys'>&{id:string;vehicleId:string;version:number;createdAt:string;parts:SetupPart[]};
export function normalizeSetup(input:unknown):SetupInput|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const v=input as Record<string,unknown>,fields=v.fields;
 if(!fields||typeof fields!=='object'||Array.isArray(fields))return null;
 const clean=(x:unknown,max:number)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x)?x.trim():null;
 const title=clean(v.title,80);if(!title)return null;
 const values={} as Record<SetupField,string>;
 for(const [key] of setupFields){const value=clean((fields as Record<string,unknown>)[key]??'',160);if(value===null)return null;values[key]=value}
 if(!values.engine)return null;
 const num=(x:unknown,min:number,max:number)=>x===null||x===undefined?null:typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:undefined;
 const boostBar=num(v.boostBar,0,10),compressionRatio=num(v.compressionRatio,4,20);
 if(boostBar===undefined||compressionRatio===undefined)return null;
 const keys=v.partKeys??[];if(!Array.isArray(keys)||keys.length>SETUP_PART_LIMIT||!keys.every(k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k))||new Set(keys).size!==keys.length)return null;
 return {title,fields:values,boostBar,compressionRatio,partKeys:keys};
}
