// Shared stainless components have two storefront paths, but one catalog row and SKU.
const steel="'Kolanka i rury nierdzewne'";
const roots="('Układ dolotowy','Układ wydechowy')";
const leaves="('Kolanka nierdzewne','Spawane kolanka nierdzewne','Rury nierdzewne','Redukcje nierdzewne')";
const welded="(mapping_status='parent_review' AND target_category=ARRAY['Układ dolotowy','Kolanka i rury nierdzewne']::text[] AND data->>'category_path'='Układ dolotowy > Kolanka i rury nierdzewne > Spawane kolanka nierdzewne welding porn')";
export const visibleCatalog="(mapping_status IN ('exact','normalized','manual') OR "+welded+")";
export const primaryCategory="(CASE WHEN "+welded+" THEN ARRAY['Układ dolotowy','Kolanka i rury nierdzewne','Spawane kolanka nierdzewne']::text[] ELSE target_category END)";
const shared="(("+primaryCategory+")[1] IN "+roots+" AND ("+primaryCategory+")[2]="+steel+" AND ("+primaryCategory+")[3] IN "+leaves+" AND cardinality("+primaryCategory+")=3)";
// Reviewed dual-use PTFE products: oil-side feed paths also belong in the fuel catalogue.
 // Do not move records or assume every oil adapter is suitable for fuel.
export const reviewedSharedPaths=[
 {source:['Układ chłodzenia','Przewody olejowe','Przewody PTFE'],target:['Układ paliwowy','Przewody paliwowe','Przewody teflonowe PTFE']},
 {source:['Układ chłodzenia','Przewody olejowe','Przewody PTFE Flex'],target:['Układ paliwowy','Przewody paliwowe','Przewody PTFE Flex']},
 {source:['Układ chłodzenia','Końcówki olejowe','PTFE'],target:['Układ paliwowy','Końcówki paliwowe','PTFE']}
] as const;
const sqlPath=(path:readonly string[])=>'ARRAY['+path.map(v=>"'"+v.replace(/'/g,"''")+"'").join(',')+']::text[]';
const dualUse=reviewedSharedPaths.map(pair=>' WHEN target_category='+sqlPath(pair.source)+" AND mapping_status IN ('exact','normalized') THEN "+sqlPath(pair.target)).join('');
export const alternateCategory="(CASE WHEN "+shared+" THEN ARRAY[CASE WHEN ("+primaryCategory+")[1]='Układ dolotowy' THEN 'Układ wydechowy' ELSE 'Układ dolotowy' END,("+primaryCategory+")[2],("+primaryCategory+")[3]]::text[]"+dualUse+" END)";
// Both public branches describe the same physical assortment. Only expand
// the selected prefix, never duplicate inventory or alter global totals.
export const intercoolerGroups=[
 ['Uniwersalne','Uniwersalne intercoolery','Universal'],
 ['Intercoolery dedykowane','Intercoolery dedykowane','Vehicle specific'],
 ['Rdzenie intercoolera','Rdzenie intercoolera','Cores'],
 ['Orurowania dedykowane','Orurowania dedykowane','Piping'],
 ['Zestawy montażowe','Zestawy montażowe','Fitting kits']
] as const;
const branches=[['Układ dolotowy','Intercooler'],['Układ chłodzenia','Intercoolery']];
export function intercoolerPeer(path:readonly string[]):string[]|null{
 const side=branches.findIndex(branch=>branch.every((part,i)=>path[i]===part));
 if(side<0||path.length>3)return null;
 const other=1-side;
 if(path.length===2)return [...branches[other]];
 const leaf=intercoolerGroups.find(group=>group[side]===path[2]);
 return leaf?[...branches[other],leaf[other]]:null;
}
export function alternateSourcePaths(path:readonly string[]):string[][]{
 const peer=intercoolerPeer(path);
 if(peer)return [peer];
 return reviewedSharedPaths.filter(pair=>path.length>0&&path.length<=pair.target.length&&path.every((v,i)=>v===pair.target[i])).map(pair=>[...pair.source]);
}
export const categoryMembership=(parameter:string)=>"(cardinality("+parameter+"::text[])=0 OR (("+primaryCategory+") @> "+parameter+"::text[] AND ("+primaryCategory+")[1:cardinality("+parameter+"::text[])]="+parameter+"::text[]) OR (("+alternateCategory+") @> "+parameter+"::text[] AND ("+alternateCategory+")[1:cardinality("+parameter+"::text[])]="+parameter+"::text[]))";
// Expand only category counts, never product listings. Global totals stay unique.
export const categoryExpansion=" CROSS JOIN LATERAL (SELECT "+primaryCategory+" AS path UNION ALL SELECT "+alternateCategory+" AS path WHERE "+alternateCategory+" IS NOT NULL) AS memberships ";

// Shared roots must include alternate membership; retain fast indexed root path elsewhere.
// The legacy welded exception changes its leaf, not its root.
export const listingRoot="(target_category[1])";
export function listingCategoryMembership(parameter:string,path:string[]){
 const peer=intercoolerPeer(path);
 if(peer)return "(target_category[1:"+path.length+"]=("+parameter+"::text[]) OR target_category[1:"+peer.length+"]="+sqlPath(peer)+")";
 return path.length===1&&!['Układ dolotowy','Układ wydechowy'].includes(path[0])&&!alternateSourcePaths(path).length
  ?listingRoot+'=('+parameter+'::text[])[1]':categoryMembership(parameter);
}
