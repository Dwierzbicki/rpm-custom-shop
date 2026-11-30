// Same-origin handoff from ITB Designer. No model is sent to a server.
export async function readItbTransfer(id){
 if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Nieprawidłowy identyfikator projektu.');
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('rpm-cam-transfer',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('models'))req.result.createObjectStore('models');};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Magazyn projektów jest zablokowany.'));
 });
 try{
  const record=await new Promise((resolve,reject)=>{
   const tx=db.transaction('models','readonly'),req=tx.objectStore('models').get('latest');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error);
  });
  if(!record||record.id!==id||record.version!==1||Date.now()-record.createdAt>3600000||!(record.blob instanceof Blob)||typeof record.name!=='string')throw Error('Przekazany projekt wygasł lub został zastąpiony. Wróć do ITB Designer i wyślij go ponownie.');
  return new File([record.blob],record.name,{type:'model/stl'});
 }finally{db.close();}
}
