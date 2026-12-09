import type {Metadata} from 'next';
import {authReturnPath} from '../lib/motolab-tools';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Odzyskiwanie hasła',robots:{index:false,follow:false},referrer:'strict-origin'};
export default async function Page({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){const query=await searchParams;return <CustomerAuthPage initialMode="reset" initialNext={authReturnPath(query.next)}/>}
