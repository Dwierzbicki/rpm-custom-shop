import {NextResponse} from 'next/server';
import {getPublicHomepageSettings} from '../../../lib/homepage-settings-db';
import {readHomepageFeatured} from '../../../lib/homepage-featured-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'no-store'};
 try{return NextResponse.json({items:await readHomepageFeatured((await getPublicHomepageSettings()).featured)},{headers})}
 catch(error){console.error('Homepage recommendations failed',error);return NextResponse.json({items:[]},{status:500,headers})}
}
