import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../lib/db';
import {validatePurchase} from '../../../../engine-hardware/purchase-data';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const prefix='engine_hardware_purchase:';
export async function GET(){try{
 const r=await getDbPool().query<{data:unknown}>("SELECT data FROM rpm_shop_settings WHERE key LIKE 'engine_hardware_purchase:%'");
 return NextResponse.json({records:r.rows.map(r=>validatePurchase(r.data)).filter(Boolean)},{headers});
 }catch{return NextResponse.json({error:'Nie udało się odczytać bazy śrub.'},{status:503,headers})}}
export async function PUT(request:Request){try{
 const origin=request.headers.get('origin');if(!origin||new URL(origin).host!==request.headers.get('host'))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 if(!request.headers.get('content-type')?.includes('application/json'))return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
 const raw=await request.text();if(raw.length>16000)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413,headers});
 let input:unknown;try{input=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}
 const record=validatePurchase(input);if(!record)return NextResponse.json({error:'Niepoprawne dane. Pomiar wymaga średnicy i notatki z weryfikacji.'},{status:400,headers});
 await getDbPool().query('INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(key) DO UPDATE SET data=EXCLUDED.data,updated_at=NOW()',[prefix+record.oem,JSON.stringify(record)]);
 return NextResponse.json({record},{headers});
 }catch{return NextResponse.json({error:'Błąd zapisu bazy śrub.'},{status:503,headers})}}
