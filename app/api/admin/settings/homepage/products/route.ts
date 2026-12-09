import {NextResponse} from 'next/server';
import {searchHomepageProducts,curatedHomepageProducts} from '../../../../../lib/homepage-merchandise-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 const headers={'Cache-Control':'private, no-store'};
 const skus=query.getAll('sku');
 if(skus.length>6||skus.some(s=>!s||s.length>120||s!==s.trim()))return NextResponse.json({error:'Nieprawidłowe SKU'},{status:400,headers});
 try{return NextResponse.json({items:skus.length?await curatedHomepageProducts(skus):await searchHomepageProducts(query.get('q')??'')},{headers})}
 catch{return NextResponse.json({error:'Nie udało się odczytać katalogu. Spróbuj ponownie.'},{status:503,headers})}
}
