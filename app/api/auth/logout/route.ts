import {NextRequest,NextResponse} from 'next/server';
import {SESSION_COOKIE,sessionCookie,trustedOrigin} from '../../../lib/native-auth-security';
import {revokeSession} from '../../../lib/native-customer-db';
export const runtime='nodejs';
export async function POST(request:NextRequest){
 if(!trustedOrigin(request))return NextResponse.json({error:'Forbidden'},{status:403});
 try{await revokeSession(request.cookies.get(SESSION_COOKIE)?.value,request.nextUrl.searchParams.get('all')==='1');
 const response=NextResponse.json({ok:true},{headers:{'Cache-Control':'private, no-store'}});
 response.cookies.set(SESSION_COOKIE,'',{...sessionCookie(),maxAge:0});
 response.cookies.set('rpm_customer_session','',{...sessionCookie(),maxAge:0});return response;
 }catch{return NextResponse.json({error:'Nie udało się zakończyć sesji.'},{status:503})}
}
