import {NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export function GET(){return NextResponse.json({error:'Logowanie zewnętrzne zostało wyłączone. Skorzystaj z konta RPM Custom.'},{status:410,headers:{'Cache-Control':'no-store'}})}
