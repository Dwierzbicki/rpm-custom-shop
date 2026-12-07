import type {Metadata} from 'next';
import Storefront from './Storefront';
import {seoRobots} from './lib/seo-policy';
export const dynamic='force-dynamic';
export function generateMetadata():Metadata{return {alternates:{canonical:'/'},robots:seoRobots(true)}}
export default function Page(){return <Storefront/>}
