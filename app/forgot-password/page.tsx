import type {Metadata} from 'next';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Odzyskiwanie hasła',robots:{index:false,follow:false},referrer:'strict-origin'};
export default function Page(){return <CustomerAuthPage initialMode="reset"/>}
