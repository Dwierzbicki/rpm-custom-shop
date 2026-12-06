import {autopayAcknowledgment,getAutopaySandbox,parseAutopayNotification} from '../../../../lib/autopay';
import {applyAutopayNotification} from '../../../../lib/autopay-orders';

export const runtime='nodejs';

async function readForm(request:Request){
 const limit=50000;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const chunks:Uint8Array[]=[];
 let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>limit){await reader.cancel();return null;}
   chunks.push(value);
  }
  return new URLSearchParams(new TextDecoder().decode(Buffer.concat(chunks)));
 }finally{reader.releaseLock();}
}

export async function POST(request:Request){
 const config=getAutopaySandbox();
 if(!config)return new Response(null,{status:404});
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded'))return new Response(null,{status:415});
 try{
  const params=await readForm(request);
  const transactions=params?.getAll('transactions');
  const event=transactions?.length===1?parseAutopayNotification(config,transactions[0]):null;
  if(!event)return new Response(null,{status:400});
  const accepted=await applyAutopayNotification(event);
  return new Response(autopayAcknowledgment(config,event.reference,accepted),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store'}});
 }catch{return new Response(null,{status:503});}
}
