import type {Diagram,Part} from './catalog';
import type {Profile} from './release';
import {m54Breakdown,needsReference,groupSections} from './m54-breakdown';

type ReportOptions={engine:string;profileId:string;revision:string|null;profiles:Profile[];parts:Part[];diagrams:Diagram[];categoryIds?:string[]};
export function buildHardwareReport({engine,profileId,revision,profiles,parts,diagrams,categoryIds}:ReportOptions){
 if(!revision&&engine!=='M54B30')return null;
 const profile=revision?profiles.find(p=>p.id===profileId&&p.engine===engine):undefined;
 if(revision&&!profile)return null;
 if(categoryIds!==undefined&&(revision||!categoryIds.length||new Set(categoryIds).size!==categoryIds.length||categoryIds.some(id=>!m54Breakdown.some(g=>g.id===id))))return null;
 const categories=!revision?m54Breakdown.filter(g=>categoryIds===undefined||categoryIds.includes(g.id)):[];
 const selected=diagrams.filter(d=>d.engine===engine&&(!revision||d.profileId===profile?.id));
 if(!selected.length)return null;
 const byKey=new Map(parts.map(p=>[p.key??p.oem,p]));
 const selectedKeys=categoryIds===undefined?null:new Set(categories.flatMap(g=>groupSections(g,selected).flatMap(s=>s.rows.map(u=>s.diagram!.id+':'+u.position))));
 const groups=selected.map(d=>({diagram:d,rows:d.usages.filter(u=>!selectedKeys||selectedKeys.has(d.id+':'+u.position)).map(usage=>({usage,part:byKey.get(usage.partKey??usage.oem)}))})).filter(g=>g.rows.length);
 const all=groups.flatMap(g=>g.rows);
 const gaps=!revision?categories.map(g=>({id:g.id,title:g.title,items:g.connections.filter(c=>needsReference(c,selected))})).filter(g=>g.items.length):[];
 const reviewed=!revision?categories.flatMap(g=>g.connections.filter(c=>c.review).map(c=>({id:c.id,title:c.title,review:c.review!}))):[];
 const missingDimensions=groups.flatMap(({diagram,rows})=>rows.filter(r=>!r.part?.dimension.trim()||r.part.dimensionStatus==='partial').map(r=>({...r,diagramId:diagram.id,source:diagram.source,vehicle:diagram.vehicle}))); 
 return {engine,profile,revision,groups,categories:categories.map(g=>({id:g.id,title:g.title})),gaps,reviewed,missingDimensions,usageCount:all.length,uniqueOem:new Set(all.map(r=>r.usage.partKey??r.usage.oem)).size,unresolvedPartCount:all.filter(r=>!r.part).length};
}
export function hardwareReportHref(engine:string,profileId:string,language:'pl'|'en',categoryIds?:string[]){
 const q=new URLSearchParams({engine,lang:language});
 if(profileId)q.set('profile',profileId);
 if(categoryIds!==undefined)q.set('groups',categoryIds.join(','));
 return '/engine-hardware/report?'+q.toString();
}
