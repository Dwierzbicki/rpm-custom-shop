import type {Metadata} from 'next';
import {cookies} from 'next/headers';
import {notFound,redirect} from 'next/navigation';
import {nativeCustomer} from '../../lib/native-customer-db';
import {SESSION_COOKIE} from '../../lib/native-auth-security';
import {authPageHref} from '../../lib/motolab-tools';
import StandaloneStorefrontHeader from '../../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../../components/storefront/StorefrontFooter';
import CheckoutPreview from './CheckoutPreview';
import './access.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'MotoLab Access – podgląd zakupu',robots:{index:false,follow:false}};
export default async function Page(){
 if(process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED!=='1'||process.env.CUSTOMER_ACCOUNTS_ENABLED!=='1')notFound();
 const customer=await nativeCustomer((await cookies()).get(SESSION_COOKIE)?.value);
 if(!customer)redirect(authPageHref('/login','/motolab/access'));
 return <><StandaloneStorefrontHeader/><CheckoutPreview/><StorefrontFooter/></>;
}
