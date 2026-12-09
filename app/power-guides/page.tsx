import {cookies} from 'next/headers';
import {notFound,redirect} from 'next/navigation';
import Storefront from '../Storefront';
import {resolveMotoLabAccess} from '../lib/motolab-access';
import {SESSION_COOKIE} from '../lib/native-auth-security';

export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
export default async function Page(){
 const access=await resolveMotoLabAccess((await cookies()).get(SESSION_COOKIE)?.value,'power');
 if(!access.allowed){if(access.reason==='authentication-required')redirect('/login?next=%2Fpower-guides');notFound()}
 return <Storefront allowPowerGuides/>;
}
