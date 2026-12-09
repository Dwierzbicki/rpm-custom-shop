import {NextResponse} from 'next/server';
import {accountFromRequest} from '../../../lib/customer-dashboard';
import {readMotoLabMembership} from '../../../lib/motolab-membership-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const membership=await readMotoLabMembership(user.id);if(!membership)return reply({error:'Sesja nieaktywna.'},401);
  return reply({user:{email:user.email,display_name:user.display_name},membership:{status:membership.status,expiresAt:membership.expiresAt},mode:'beta',checkoutPreview:process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED==='1'});
 }catch{return reply({error:'Nie udało się pobrać dostępu.'},503)}
}
