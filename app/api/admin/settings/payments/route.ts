import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
import {NextResponse} from 'next/server';
import {getPaymentSettings,savePaymentSettings} from '../../../../lib/settings-db';
import {validPaymentSettings,paymentSettingsIssue} from '../../../../lib/payment-settings';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){try{return NextResponse.json({payments:await getPaymentSettings()},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({error:'Nie można pobrać ustawień płatności'},{status:503})}}
export async function PUT(request:Request){
 try{
  if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Wymagany JSON'},{status:415});
  const raw=await boundedAuthBody(request,16384);if(raw===null)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413});let body;try{body=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400})}const value=body?.payments;
  if(!validPaymentSettings(value))return NextResponse.json({error:'Uzupełnij dane przelewu lub wyłącz tę metodę'},{status:400});
  const issue=paymentSettingsIssue(value);if(issue)return NextResponse.json({error:issue},{status:400});
  await savePaymentSettings(value);
  return NextResponse.json({payments:value});
 }catch{return NextResponse.json({error:'Nie udało się zapisać ustawień płatności'},{status:500})}
}
