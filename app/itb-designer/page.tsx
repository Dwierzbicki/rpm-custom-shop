import type {Metadata} from 'next';
import {cookies} from 'next/headers';
import {notFound,redirect} from 'next/navigation';
import {resolveMotoLabAccess} from '../lib/motolab-access';
import {SESSION_COOKIE} from '../lib/native-auth-security';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import MotoLabNavigation from '../components/storefront/MotoLabNavigation';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import ItbWorkspace from './workspace';
import './itb.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'ITB Designer',robots:{index:false,follow:false}};
export default async function Page(){
 const access=await resolveMotoLabAccess((await cookies()).get(SESSION_COOKIE)?.value,'itb');
 if(!access.allowed){if(access.reason==='authentication-required')redirect('/login?next=%2Fitb-designer');notFound()}
 return <><StandaloneStorefrontHeader/><MotoLabNavigation active="itb"/><div className="rpm-itb-workspace"><ItbWorkspace key={access.customerId} customerId={access.customerId}/></div><StorefrontFooter/></>;
}
