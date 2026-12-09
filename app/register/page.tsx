import type {Metadata} from 'next';
import {authReturnPath} from '../lib/motolab-tools';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Rejestracja',robots:{index:false,follow:false},referrer:'strict-origin'};
export default async function Page({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){const query=await searchParams;return <CustomerAuthPage initialMode="register" initialNext={authReturnPath(query.next)}/>}
