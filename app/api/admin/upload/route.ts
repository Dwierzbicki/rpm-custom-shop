import {NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {trustedOrigin} from '../../../lib/native-auth-security';
import {boundedMultipart,sanitizeProductImage,MAX_PRODUCT_IMAGE_BYTES} from '../../../lib/product-image-upload';
export const runtime='nodejs';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
let active=0;
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='multipart/form-data')return reply({error:'Wymagany plik'},415);
 const cloud=process.env.CLOUDINARY_CLOUD_NAME,key=process.env.CLOUDINARY_API_KEY,secret=process.env.CLOUDINARY_API_SECRET;
 if(!cloud||!key||!secret)return reply({error:'Skonfiguruj Cloudinary w Renderze.'},503);
 if(active>=2)return reply({error:'Trwa przesyłanie zdjęć. Spróbuj ponownie.'},429);
 active++;
 try{
  let form:FormData|null;try{form=await boundedMultipart(request)}catch{return reply({error:'Niepoprawny formularz pliku'},400)}
  if(form===null)return reply({error:'Zdjęcie musi mieć maksymalnie 5 MB'},413);
  const files=form.getAll('file');const file=files[0];
  if(files.length!==1||!(file instanceof File)||Array.from(form.keys()).some(k=>k!=='file'))return reply({error:'Wybierz jedno zdjęcie'},400);
  if(file.size===0||file.size>MAX_PRODUCT_IMAGE_BYTES)return reply({error:'Zdjęcie musi mieć maksymalnie 5 MB'},413);
  const safe=await sanitizeProductImage(Buffer.from(await file.arrayBuffer()));
  if(!safe)return reply({error:'Niepoprawny lub za duży obraz JPG, PNG, WEBP (maks. 24 Mpx).'},415);
  const timestamp=Math.floor(Date.now()/1000),folder=new URL(request.url).searchParams.get('scope')==='homepage'?'rpm-custom/homepage':'rpm-custom/products';
  const signature=createHash('sha1').update('folder='+folder+'&timestamp='+timestamp+secret).digest('hex');
  const upload=new FormData();upload.set('file',new Blob([Uint8Array.from(safe.bytes)],{type:safe.mime}),safe.filename);upload.set('api_key',key);upload.set('timestamp',String(timestamp));upload.set('folder',folder);upload.set('signature',signature);
  const response=await fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(cloud)+'/image/upload',{method:'POST',body:upload,signal:AbortSignal.timeout(20000)});
  const data=await response.json();
  if(!response.ok||typeof data.secure_url!=='string'||!/^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\//.test(data.secure_url))return reply({error:'Cloudinary odrzucił zdjęcie. Sprawdź konfigurację konta.'},502);
  return reply({url:data.secure_url});
 }catch{return reply({error:'Nie udało się przesłać zdjęcia'},502)}finally{active--}
}
