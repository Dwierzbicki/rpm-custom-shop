import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Public liveness only; never expose database status, secrets or versions. */
export function GET(){return NextResponse.json({status:'ok'},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}})}
export function HEAD(){return new Response(null,{status:200,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}})}
