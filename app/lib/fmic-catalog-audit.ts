export type CategoryAuditPath={path:string[];direct:number;listed:number;available:number;missingSource:number;missingImages:number};
export function buildCategoryAudit(paths:string[][],rows:CategoryAuditPath[]){
 const exact=new Map(rows.map(row=>[JSON.stringify(row.path),row]));
 const prefix=(p:string[],q:string[])=>p.length<=q.length&&p.every((v,i)=>v===q[i]);
 return {unknown:rows.filter(r=>!paths.some(p=>JSON.stringify(p)===JSON.stringify(r.path))),categories:paths.map(path=>{
  const row=exact.get(JSON.stringify(path));
  const leaf=!paths.some(q=>q.length>path.length&&prefix(path,q));
  // These are exact memberships, not sums across descendants (which may overlap).
  return {path,leaf,direct:row?.direct??0,listed:row?.listed??0,available:row?.available??0,missingSource:row?.missingSource??0,missingImages:row?.missingImages??0};
 })};
}
/** Both inputs must contain the same scope from authoritative, complete snapshots. */
export function compareCategorySkus(expected:string[],actual:string[]){
 const a=new Set(expected),b=new Set(actual);
 return {expected:a.size,actual:b.size,missing:[...a].filter(s=>!b.has(s)).sort(),extra:[...b].filter(s=>!a.has(s)).sort()};
}
