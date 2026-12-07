import Storefront from '../page';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {SESSION_COOKIE} from '../lib/native-auth-security';
import {nativeCustomer} from '../lib/native-customer-db';
export const dynamic='force-dynamic';
export default async function Page(){
 const token=(await cookies()).get(SESSION_COOKIE)?.value;
 if(process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'&&token&&await nativeCustomer(token))redirect('/account?tab=garage');
 return <Storefront/>;
}
