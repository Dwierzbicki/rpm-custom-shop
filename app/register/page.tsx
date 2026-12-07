import type {Metadata} from 'next';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Rejestracja',robots:{index:false,follow:false},referrer:'strict-origin'};
export default function Page(){return <CustomerAuthPage initialMode="register"/>}
