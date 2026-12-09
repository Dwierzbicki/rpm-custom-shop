import {NextResponse} from 'next/server';
import {readHomepageFeatured} from '../../../../../lib/homepage-featured-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const query=new URL(request.url).searchParams,mode=query.get('mode'),skus=query.getAll('sku');
 const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
 if((mode!=='auto'&&mode!=='manual')||query.getAll('mode').length!==1||skus.length>6||new Set(skus).size!==skus.length||skus.some(s=>!s||s.length>120||s!==s.trim()||/[\u0000-\u001f\u007f<>]/.test(s))||(mode==='manual'&&!skus.length)||(mode==='auto'&&skus.length))return NextResponse.json({error:'Nieprawidłowy wybór produktów'},{status:400,headers});
 try{return NextResponse.json({items:await readHomepageFeatured({mode,skus})},{headers})}catch{return NextResponse.json({error:'Katalog chwilowo niedostępny'},{status:503,headers})}
}
