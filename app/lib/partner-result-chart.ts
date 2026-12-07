import sharp from 'sharp';
import {MAX_PARTNER_CHART_BYTES} from './partner-results';
/** Accept only actual JPEG/PNG, decode and re-encode to strip EXIF and other metadata. */
export async function sanitizePartnerChart(base64:string):Promise<Buffer>{
 const raw=Buffer.from(base64,'base64');
 if(!raw.length||raw.length>MAX_PARTNER_CHART_BYTES)throw Error('Niepoprawny rozmiar wykresu.');
 const png=raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpg=raw[0]===255&&raw[1]===216&&raw[2]===255;
 if(!png&&!jpg)throw Error('Dozwolone są wyłącznie JPG i PNG.');
 const image=sharp(raw,{limitInputPixels:16000000,failOn:'error'});
 const metadata=await image.metadata();
 if(!['jpeg','png'].includes(metadata.format??'')||(metadata.pages??1)>1)throw Error('Niepoprawny format wykresu.');
 const result=await image.rotate().resize({width:2000,height:2000,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:90}).toBuffer();
 if(result.length>MAX_PARTNER_CHART_BYTES)throw Error('Wykres po przetworzeniu jest za duży.');
 return result;
}
