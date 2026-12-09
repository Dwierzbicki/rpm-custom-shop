import {NextResponse} from 'next/server';
import {getHomepageHistory} from '../../../../../lib/homepage-settings-db';
import {parseHomepageHistoryBefore} from '../../../../../lib/homepage-history';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 const values=query.getAll('before');
 const before=values.length===1?parseHomepageHistoryBefore(values[0]):undefined;
 if(values.length>1||before===null)return NextResponse.json({error:'Nieprawidłowy numer wersji'},{status:400,headers});
 try{return NextResponse.json(await getHomepageHistory(before),{headers})}catch{return NextResponse.json({error:'Nie można odczytać historii publikacji.'},{status:503,headers})}
}
