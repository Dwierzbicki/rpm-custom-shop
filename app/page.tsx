import type {Metadata} from 'next';
import Storefront from './Storefront';
import {getPublicHomepageSettings} from './lib/homepage-settings-db';
import {seoRobots} from './lib/seo-policy';
export const dynamic='force-dynamic';
export function generateMetadata():Metadata{return {alternates:{canonical:'/'},robots:seoRobots(true)}}
export default async function Page(){return <Storefront homepage={await getPublicHomepageSettings()}/>}
