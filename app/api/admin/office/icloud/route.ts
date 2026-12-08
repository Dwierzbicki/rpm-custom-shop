import {NextResponse} from 'next/server';
import {trustedOrigin,boundedAuthBody} from '../../../../lib/native-auth-security';
import {iCloudConfigured,syncOfficeCalendar} from '../../../../lib/office-icloud';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
export async function GET(){return NextResponse.json({configured:iCloudConfigured()},{headers})}
export async function POST(request:Request){
 if(!trustedOrigin(request))return NextResponse.json({status:'forbidden'},{status:403,headers});
 const body=await boundedAuthBody(request,256);if(body===null)return NextResponse.json({status:'invalid'},{status:413,headers});if(body.trim()&&body.trim()!=='{}')return NextResponse.json({status:'invalid'},{status:400,headers}); // tolerate older cached clients
 try{return NextResponse.json(await syncOfficeCalendar(),{headers})}catch{return NextResponse.json({status:'error',count:0},{status:503,headers})}
}
