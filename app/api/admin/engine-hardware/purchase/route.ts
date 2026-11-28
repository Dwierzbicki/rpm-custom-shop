import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../lib/db';
import {validatePurchase} from '../../../../engine-hardware/purchase-data';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
let setup:Promise<unknown>|undefined;
async function ensure(){setup??=getDbPool().query('CREATE TABLE IF NOT EXISTS rpm_engine_hardware_purchase (oem TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');try{await setup}catch(e){setup=undefined;throw e}}
export async function GET(){try{
 await ensure();const r=await getDbPool().query<{data:unknown}>('SELECT data FROM rpm_engine_hardware_purchase');
 return NextResponse.json({records:r.rows.map(r=>validatePurchase(r.data)).filter(Boolean)},{headers});
 }catch{return NextResponse.json({error:'Nie udało się odczytać bazy śrub.'},{status:503,headers})}}
export async function PUT(request:Request){try{
 const origin=request.headers.get('origin');if(!origin||new URL(origin).host!==request.headers.get('host'))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 if(!request.headers.get('content-type')?.includes('application/json'))return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
 const raw=await request.text();if(raw.length>16000)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413,headers});
 let input:unknown;try{input=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}
 const record=validatePurchase(input);if(!record)return NextResponse.json({error:'Niepoprawne dane. Pomiar wymaga średnicy i notatki z weryfikacji.'},{status:400,headers});
 await ensure();await getDbPool().query('INSERT INTO rpm_engine_hardware_purchase(oem,data,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(oem) DO UPDATE SET data=EXCLUDED.data,updated_at=NOW()',[record.oem,JSON.stringify(record)]);
 return NextResponse.json({record},{headers});
 }catch{return NextResponse.json({error:'Błąd zapisu bazy śrub.'},{status:503,headers})}}
