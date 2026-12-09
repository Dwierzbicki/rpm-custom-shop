// Read bounded ZIP entries (stored or raw DEFLATE); never unpack attachments to disk.
export const MAX_IMPORT_BYTES=40*1024*1024;
const MAX_EXPANDED=80*1024*1024;
type Entry={method:number;flags:number;size:number;packed:number;offset:number;crc:number};
function crc32(data:Uint8Array){let crc=0xffffffff;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}return (crc^0xffffffff)>>>0;}
export function packagePath(path:string,relative=""){
 const parts=(path.startsWith("/")?path.slice(1):relative+path).split("/");
 if(parts.some(p=>!p||p===".."||p==="."||/[\\\u0000-\u001f:%?#]/.test(p)))throw Error("Nieobsługiwana ścieżka w 3MF.");
 return parts.join("/");
}
export function readZip(buffer:ArrayBuffer){
 if(buffer.byteLength>MAX_IMPORT_BYTES||buffer.byteLength<22)throw Error("Nieprawidłowy lub za duży plik ZIP.");
 const bytes=new Uint8Array(buffer),d=new DataView(buffer);
 const u16=(n:number)=>d.getUint16(n,true),u32=(n:number)=>d.getUint32(n,true);
 const dec=new TextDecoder("utf-8",{fatal:true});let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break;}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error("Nieobsługiwane archiwum ZIP.");
 const count=u16(end+10),start=u32(end+16),length=u32(end+12);
 if(count>4096||start+length!==end)throw Error("Nieprawidłowy katalog ZIP.");
 const entries=new Map<string,Entry>();let pos=start,total=0;
 for(let i=0;i<count;i++){
  if(pos+46>end||u32(pos)!==0x02014b50)throw Error("Uszkodzony katalog ZIP.");
  const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16),packed=u32(pos+20),size=u32(pos+24),n=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),offset=u32(pos+42);
  if(pos+46+n+extra+comment>end||offset+30>start||u16(pos+34)!==0)throw Error("Uszkodzony wpis ZIP.");
  const name=dec.decode(bytes.subarray(pos+46,pos+46+n));pos+=46+n+extra+comment;
  if(name.endsWith("/"))continue;
  const path=packagePath(name);if(entries.has(path))throw Error("Powielony wpis ZIP.");
  if(flags&1)throw Error("Archiwa szyfrowane nie są obsługiwane.");
  entries.set(path,{method,flags,size,packed,offset,crc});
 }
 if(pos!==end)throw Error("Nieprawidłowy katalog ZIP.");
 const cache=new Map<string,Promise<Uint8Array>>();
 async function extract(path:string,e:Entry){
  const at=e.offset;if(u32(at)!==0x04034b50||u16(at+8)!==e.method||u16(at+6)!==e.flags)throw Error("Uszkodzony nagłówek ZIP.");
  const n=u16(at+26),extra=u16(at+28),begin=at+30+n+extra;
  if(begin+e.packed>start||dec.decode(bytes.subarray(at+30,at+30+n))!==path)throw Error("Uszkodzony wpis ZIP.");
  if(e.size>MAX_EXPANDED||total+e.size>MAX_EXPANDED)throw Error("Limit rozpakowanej geometrii 80 MB.");
  total+=e.size;
  let data:Uint8Array;
  if(e.method===0){if(e.packed!==e.size)throw Error("Uszkodzony wpis ZIP.");data=bytes.slice(begin,begin+e.packed);}
  else if(e.method===8){
   const reader=new Blob([bytes.slice(begin,begin+e.packed)]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
   const out=new Uint8Array(e.size);let used=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;if(used+value.byteLength>e.size)throw Error("Przekroczony rozmiar wpisu ZIP.");out.set(value,used);used+=value.byteLength;}}
   finally{await reader.cancel();reader.releaseLock();}
   if(used!==e.size)throw Error("Niepełny wpis ZIP.");data=out;
  }else throw Error("Nieobsługiwana kompresja ZIP.");
  if(crc32(data)!==e.crc)throw Error("Błędna suma kontrolna ZIP.");
  return data;
 }
 return {has:(path:string)=>entries.has(path),read:(path:string)=>{const e=entries.get(path);if(!e)throw Error("Brak części modelu: "+path);if(!cache.has(path))cache.set(path,extract(path,e));return cache.get(path)!;}};
}
