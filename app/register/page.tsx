import type {Metadata} from 'next';
import CustomerAuthPage from '../components/shared/CustomerAuthPage';
export const metadata:Metadata={title:'Rejestracja',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function Page(){return <CustomerAuthPage initialMode="register"/>}
