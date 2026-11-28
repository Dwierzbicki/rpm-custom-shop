import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import {parts,diagrams} from './catalog';
import HardwareCatalog from './HardwareCatalog';
import {getHardwareRelease} from './release-loader';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'RPM Engine Hardware | RPM Custom',robots:{index:false,follow:false}};
export default async function Page(){
 const check=getHardwareRelease(),release=check.ok?check.release:null;
 if(!release&&process.env.ENGINE_HARDWARE_PREVIEW!=='1')notFound();
 const catalogParts=release?.parts??parts,catalogDiagrams=release?.diagrams??diagrams;
 return <><StandaloneStorefrontHeader/><HardwareCatalog catalogParts={catalogParts} catalogDiagrams={catalogDiagrams} profiles={release?.profiles??[]} revision={release?.revision??null}/><StorefrontFooter/></>;
}
