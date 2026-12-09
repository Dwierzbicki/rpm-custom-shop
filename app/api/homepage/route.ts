import {NextResponse} from 'next/server';
import {getPublicHomepageSettings} from '../../lib/homepage-settings-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){return NextResponse.json({homepage:await getPublicHomepageSettings()},{headers:{'Cache-Control':'no-store'}})}
