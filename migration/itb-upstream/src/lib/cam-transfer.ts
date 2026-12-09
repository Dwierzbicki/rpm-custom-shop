// Keep the binary STL on the same origin; only the handoff token is in the URL.
export async function writeCamTransfer(blob:Blob,name:string):Promise<string>{
 if(!blob.size||blob.size>30*1024*1024)throw new Error("CAM przyjmuje STL do 30 MB.");
 const id=crypto.randomUUID();
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open("rpm-cam-transfer",1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("models"))req.result.createObjectStore("models");};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error("Magazyn projektów jest zablokowany."));
 });
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction("models","readwrite");
   tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
   tx.objectStore("models").put({version:1,id,createdAt:Date.now(),blob,name},"latest");
  });
  return id;
 }finally{db.close();}
}
