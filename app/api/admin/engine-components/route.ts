import {NextResponse} from 'next/server';
import {getComponents} from '../../../lib/engine-components-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
import {saveComponents} from '../../../lib/engine-components-store';
import {validateComponents} from '../../../lib/engine-components';
export async function GET(){try{return NextResponse.json({rows:await getComponents()},{headers})}catch{return NextResponse.json({error:'Błąd odczytu bazy'},{status:503,headers})}}
export async function PUT(req:Request){try{
 const origin=req.headers.get('origin');if(!origin||new URL(origin).host!==req.headers.get('host'))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 if(!req.headers.get('content-type')?.includes('application/json'))return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
 const raw=await req.text();if(raw.length>1000000)return NextResponse.json({error:'Za duży plik'},{status:413,headers});
 let data:unknown;try{data=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}
 if(!validateComponents(data))return NextResponse.json({error:'Niepoprawne dane: sprawdź ID, zakresy, źródła i typ części.'},{status:400,headers});
 await saveComponents(data);return NextResponse.json({ok:true,count:data.length},{headers});
 }catch{return NextResponse.json({error:'Nie udało się zapisać katalogu'},{status:503,headers})}}
