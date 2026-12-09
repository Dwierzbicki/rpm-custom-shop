import type {Metadata} from 'next';
import PreviewClient from './PreviewClient';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Prywatny podgląd HP',robots:{index:false,follow:false}};
export default function Page(){return <PreviewClient/>}
