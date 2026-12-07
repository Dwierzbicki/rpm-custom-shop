import type {MetadataRoute} from 'next';
import {seoEnabled} from './lib/seo-policy';
import {initialSitemap} from './lib/seo-content';
import {getCatalog} from './lib/catalog-db';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(!seoEnabled())return [];
 // A failed catalogue read must fail the response, not silently publish an incomplete map.
 return initialSitemap(await getCatalog());
}
