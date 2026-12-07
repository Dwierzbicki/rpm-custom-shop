import {NextRequest,NextResponse} from 'next/server';
import {SESSION_COOKIE} from '../../../lib/native-auth-security';
import {nativeCustomer} from '../../../lib/native-customer-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
 const headers={'Cache-Control':'private, no-store'};
 try{const user=process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'?await nativeCustomer(request.cookies.get(SESSION_COOKIE)?.value):null;return NextResponse.json({user},{headers})}catch{return NextResponse.json({user:null},{status:503,headers})}
}
