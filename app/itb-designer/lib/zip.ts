/** Small dependency-free ZIP writer (stored/uncompressed). Used by 3MF and Fusion bundle. */
function crc32(bytes:Uint8Array):number {
  let crc=0xffffffff;
  for(const byte of bytes) {
    crc ^= byte;
    for(let k=0;k<8;k++) crc=(crc>>>1)^(0xedb88320 & -(crc & 1));
  }
  return (crc^0xffffffff)>>>0;
}

export function zipStored(files:{name:string;data:Uint8Array}[], mime="application/zip"):Blob {
  const enc=new TextEncoder();
  const parts:Uint8Array[]=[], central:Uint8Array[]=[];
  let offset=0;
  const u16=(d:DataView,o:number,v:number)=>d.setUint16(o,v,true);
  const u32=(d:DataView,o:number,v:number)=>d.setUint32(o,v,true);
  for(const file of files) {
    if(!file.name || file.name.startsWith("/") || file.name.includes("..")) throw new Error("Nieprawidłowa ścieżka ZIP");
    const name=enc.encode(file.name), size=file.data.byteLength, crc=crc32(file.data);
    const local=new Uint8Array(30+name.length), ld=new DataView(local.buffer);
    u32(ld,0,0x04034b50);u16(ld,4,20);u16(ld,6,0x0800);u16(ld,8,0);
    u32(ld,14,crc);u32(ld,18,size);u32(ld,22,size);u16(ld,26,name.length);
    local.set(name,30);parts.push(local,file.data);
    const cd=new Uint8Array(46+name.length), d=new DataView(cd.buffer);
    u32(d,0,0x02014b50);u16(d,4,20);u16(d,6,20);u16(d,8,0x0800);u16(d,10,0);
    u32(d,16,crc);u32(d,20,size);u32(d,24,size);
    u16(d,28,name.length);u32(d,42,offset);cd.set(name,46);
    central.push(cd);
    offset+=local.length+size;
  }
  const size=central.reduce((sum,a)=>sum+a.length,0);
  const end=new Uint8Array(22), d=new DataView(end.buffer);
  u32(d,0,0x06054b50);u16(d,8,files.length);u16(d,10,files.length);
  u32(d,12,size);u32(d,16,offset);
  return new Blob([...parts,...central,end] as BlobPart[],{type:mime});
}
