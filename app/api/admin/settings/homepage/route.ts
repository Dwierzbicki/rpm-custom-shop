import {NextResponse} from 'next/server';
import {getHomepageSettings,saveHomepageSettings} from '../../../../lib/homepage-settings-db';
import {parseHomepage} from '../../../../lib/homepage-settings';
import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){try{return json({homepage:await getHomepageSettings()})}catch{return json({error:'Nie można pobrać konfiguracji HP.'},503)}}
export async function PUT(request:Request){
 if(!trustedOrigin(request))return json({error:'Niedozwolone pochodzenie'},403);
 if(!(request.headers.get('content-type')??'').toLowerCase().startsWith('application/json'))return json({error:'Wymagany JSON'},415);
 const raw=await boundedAuthBody(request,16384);if(raw===null)return json({error:'Zbyt duże lub nieprawidłowe żądanie'},413);
 let body;try{body=JSON.parse(raw)}catch{return json({error:'Nieprawidłowy JSON'},400)}
 const settings=parseHomepage(body?.homepage);if(!settings)return json({error:'Nieprawidłowa konfiguracja HP'},400);
 try{const saved=await saveHomepageSettings(settings);return saved?json({homepage:saved}):json({error:'Konfiguracja została zmieniona w innej karcie. Odśwież i spróbuj ponownie.'},409)}catch{return json({error:'Nie udało się zapisać ustawień'},503)}
}
