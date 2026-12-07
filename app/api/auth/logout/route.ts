import {recordSecurityEvent} from '../../../lib/customer-security-events';
import {NextRequest,NextResponse} from 'next/server';
import {SESSION_COOKIE,sessionCookie,trustedOrigin} from '../../../lib/native-auth-security';
import {revokeSession} from '../../../lib/native-customer-db';
export const runtime='nodejs';
export async function POST(request:NextRequest){
 const all=request.nextUrl.searchParams.get('all')==='1',action=all?'logout_all':'logout';
 if(!trustedOrigin(request)){await recordSecurityEvent(request,action,'invalid_origin');return NextResponse.json({error:'Forbidden'},{status:403})}
 try{await revokeSession(request.cookies.get(SESSION_COOKIE)?.value,request.nextUrl.searchParams.get('all')==='1');
 await recordSecurityEvent(request,action,'completed');const response=NextResponse.json({ok:true},{headers:{'Cache-Control':'private, no-store'}});
 response.cookies.set(SESSION_COOKIE,'',{...sessionCookie(),maxAge:0});
 response.cookies.set('rpm_native_session','',{...sessionCookie(),maxAge:0});
 response.cookies.set('rpm_customer_session','',{...sessionCookie(),maxAge:0});return response;
 }catch{await recordSecurityEvent(request,action,'internal_error');return NextResponse.json({error:'Nie udało się zakończyć sesji.'},{status:503})}
}
