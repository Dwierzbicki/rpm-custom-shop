// Apply only to storefront views. Source identity, variant snapshots and imports stay intact.
export function storefrontName(sku:string,name:string){
 if(/^REN-4-0(?:68|69|70)-(?:B|CTR|FTR|G|N|NTR|P|PI|R|RTR|TR|W|Y)$/.test(sku)
    &&name.startsWith('Renault 19 1.9D 1989-1985 ')&&name.endsWith(' przewody hamulcowe HEL teflonowe w stalowym oplocie'))
  return name.replace(' 1989-1985 ',' ');
 if(/^COM-C457[0-3]-027$/.test(sku)
    &&/^USZCZELKA GŁOWICY COMETIC (?:96|100)MM \.027 inch MLS, NISSAN SKYLINE R34 GT-R VR38DETT V6 (?:LHS|RHS)$/.test(name))
  return name.replace('SKYLINE R34 GT-R ','');
 return name;
}

type Row={sku:string;name:string;manual_id?:number|null};
export function displayRow<T extends Row>(row:T):T{
 if(row.manual_id!=null)return row;
 const name=storefrontName(row.sku,row.name);
 return name===row.name?row:{...row,name};
}
export function displayListing<T extends Row & {variants?:Row[]|null}>(row:T){
 const item=displayRow(row);
 return item.variants?.length?{...item,variants:item.variants.map(displayRow)}:item;
}

// A supplier colour chart, never a photo of the specific kit or its connectors.
export const helChart='https://fmic.pl/media/catalog/product/cache/e44e87d7c1b08201547084833cdc1e53/H/E/HEL_Brakeline-1.jpg';
export function shouldShowHelChart(title:string,src?:string|null){
 return !src && title.endsWith(' przewody hamulcowe HEL teflonowe w stalowym oplocie');
}
