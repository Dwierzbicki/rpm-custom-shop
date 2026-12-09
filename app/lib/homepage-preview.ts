import {parseHomepage,type HomepageSettings} from './homepage-settings';
export const HOMEPAGE_PREVIEW_PATH='/admin-homepage-preview';
export const HOMEPAGE_PREVIEW_DEVICES={desktop:{width:1440,height:900,label:'Komputer'},tablet:{width:768,height:1024,label:'Tablet'},mobile:{width:390,height:844,label:'Telefon'}} as const;
export type HomepagePreviewDevice=keyof typeof HOMEPAGE_PREVIEW_DEVICES;
export type HomepagePreviewMessage={type:'rpm-homepage-preview-draft-v1';homepage:HomepageSettings;lang:'pl'|'en'};
export const HOMEPAGE_PREVIEW_READY='rpm-homepage-preview-ready-v1';
export function parsePreviewMessage(value:unknown):HomepagePreviewMessage|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(v.type!=='rpm-homepage-preview-draft-v1'||(v.lang!=='pl'&&v.lang!=='en'))return null;
 const homepage=parseHomepage(v.homepage);return homepage?{type:v.type,homepage,lang:v.lang}:null;
}
export function trustedPreviewEvent(event:{origin:string;source:unknown},origin:string,expectedSource:unknown){return !!expectedSource&&event.origin===origin&&event.source===expectedSource}
