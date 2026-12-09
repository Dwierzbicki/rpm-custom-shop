import type {Metadata} from 'next';
import {authReturnPath} from '../lib/motolab-tools';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Logowanie',robots:{index:false,follow:false},referrer:'strict-origin'};
export default async function Page({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){const query=await searchParams;return <CustomerAuthPage initialMode="login" initialNext={authReturnPath(query.next)}/>}
