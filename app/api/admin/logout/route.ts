import {NextRequest,NextResponse} from 'next/server';
import {trustedOrigin} from '../../../lib/native-auth-security';
import {adminConfig,adminCredentialKey,adminCookie,ADMIN_COOKIE} from '../../../lib/admin-session-security';
import {revokeAdminSession} from '../../../lib/admin-session-db';
export const runtime='nodejs';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function POST(request:NextRequest){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 const config=adminConfig();if(!config)return reply({error:'Sesja niedostępna.'},503);
 try{await revokeAdminSession(request.cookies.get(ADMIN_COOKIE)?.value,adminCredentialKey(config),request.nextUrl.searchParams.get('all')==='1');const response=reply({ok:true});response.cookies.set(ADMIN_COOKIE,'',{...adminCookie(),maxAge:0});return response}catch{return reply({error:'Nie udało się odwołać sesji.'},503)}
}
