import {NextResponse} from 'next/server';
import {iCloudConfigured,syncOfficeCalendar} from '../../../../lib/office-icloud';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
export async function GET(){return NextResponse.json({configured:iCloudConfigured()},{headers})}
export async function POST(request:Request){
 try{const origin=request.headers.get('origin'),host=request.headers.get('host');if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({status:'forbidden'},{status:403,headers})}catch{return NextResponse.json({status:'forbidden'},{status:403,headers})}
 try{return NextResponse.json(await syncOfficeCalendar(),{headers})}catch{return NextResponse.json({status:'error',count:0},{status:503,headers})}
}
