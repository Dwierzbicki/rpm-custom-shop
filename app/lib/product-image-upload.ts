import sharp from 'sharp';
export const MAX_PRODUCT_IMAGE_BYTES=5*1024*1024;
export const MAX_PRODUCT_MULTIPART_BYTES=MAX_PRODUCT_IMAGE_BYTES+65536;
export async function boundedMultipart(request:Request,max=MAX_PRODUCT_MULTIPART_BYTES):Promise<FormData|null>{
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))return null;
 if(!request.body)return new FormData();
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();return null}chunks.push(value)}}
 finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
 return new Response(bytes,{headers:{'Content-Type':request.headers.get('content-type')??''}}).formData();
}
export async function sanitizeProductImage(bytes:Buffer):Promise<{bytes:Buffer;mime:string;filename:string}|null>{
 if(!bytes.length||bytes.length>MAX_PRODUCT_IMAGE_BYTES)return null;
 const jpeg=bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
 const png=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const webp=bytes.length>12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!jpeg&&!png&&!webp)return null;
 try{
  const format=jpeg?'jpeg':png?'png':'webp';
  const image=sharp(bytes,{limitInputPixels:24000000,failOn:'error'}),metadata=await image.metadata();
  if(metadata.format!==format||(metadata.pages??1)!==1||!metadata.width||!metadata.height||metadata.width*metadata.height>24000000)return null;
  const transformed=image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true});
  const result=await (jpeg?transformed.jpeg({quality:90}):png?transformed.png():transformed.webp({quality:90})).toBuffer();
  if(!result.length||result.length>MAX_PRODUCT_IMAGE_BYTES)return null;
  return {bytes:result,mime:'image/'+format,filename:'product-image.'+(jpeg?'jpg':format)};
 }catch{return null}
}
