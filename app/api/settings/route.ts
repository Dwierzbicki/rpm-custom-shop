import {NextResponse} from 'next/server';
import {getAutopaySandbox} from '../../lib/autopay';
import {getShippingSettings,getPaymentSettings} from '../../lib/settings-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){try{return NextResponse.json({shipping:await getShippingSettings(),payments:{...await getPaymentSettings(),autopaySandboxEnabled:!!getAutopaySandbox()}},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({error:'Nie można pobrać ustawień dostawy'},{status:503})}}
