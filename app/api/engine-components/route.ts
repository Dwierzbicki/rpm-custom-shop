import {NextResponse} from 'next/server';
import {getComponents} from '../../lib/engine-components-store';
import {COMPONENT_SEED} from '../../lib/engine-components';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){try{return NextResponse.json({rows:await getComponents(),fallback:false},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({rows:COMPONENT_SEED,fallback:true},{headers:{'Cache-Control':'no-store'}})}}