import Storefront from '../../Storefront';
import {notFound} from 'next/navigation';
import {resolveCategoryPath} from '../../category-routing';
import {categoryMetadata} from '../../lib/seo-content';
type Props={params:Promise<{slug:string[]}>};
async function category(params:Props['params']){const path=resolveCategoryPath('/sklep/'+(await params).slug.join('/'));if(!path?.length)notFound();return path}
export async function generateMetadata({params}:Props){return categoryMetadata(await category(params))}
export default async function Page({params}:Props){await category(params);return <Storefront/>}
