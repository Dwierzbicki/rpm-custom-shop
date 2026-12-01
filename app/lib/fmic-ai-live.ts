// Read actual Responses SSE events. Never expose raw reasoning or unreviewed output.
export type LiveProgress={stage:string;searches:number;characters:number;message:string};
export async function consumeResearchStream(stream:ReadableStream<Uint8Array>,onProgress:(progress:LiveProgress)=>Promise<void>){
 const reader=stream.getReader(),decoder=new TextDecoder();
 let buffer='',stage='connecting',searches=0,characters=0,last=0;
 const completed=new Set<string>();
 let result:unknown;
 const emit=async(next:string,message:string,force=false)=>{
  if(!force&&next===stage&&Date.now()-last<1000)return;
  stage=next;last=Date.now();await onProgress({stage,searches,characters,message});
 };
 async function frame(raw:string){
  const payload=raw.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
  if(!payload||payload==='[DONE]')return;
  const e=JSON.parse(payload);
  switch(e.type){
   case 'response.created':case 'response.in_progress':
    await emit('accepted','OpenAI przyjął zapytanie.');break;
   case 'response.web_search_call.in_progress':case 'response.web_search_call.searching':
    await emit('searching','Trwa wyszukiwanie i sprawdzanie źródeł.');break;
   case 'response.web_search_call.completed':
    if(typeof e.item_id==='string'&&!completed.has(e.item_id)){completed.add(e.item_id);searches++;}
    await emit('search-completed','Zakończono wyszukiwanie źródeł.',true);break;
   case 'response.output_text.delta':
    if(typeof e.delta==='string')characters+=e.delta.length;
    await emit('writing','AI generuje opis i specyfikację.');break;
   case 'response.completed':
    result=e.response;await emit('validating','Odpowiedź kompletna. Sprawdzanie struktury i cytowań.',true);break;
   case 'response.incomplete':
    if(e.response){result=e.response;await emit('validating','API zwróciło niepełną odpowiedź.',true);break}
    throw Error('AI_INCOMPLETE');
   case 'response.failed':case 'error':
    throw Error('AI_RESPONSE_FAILED');
  }
 }
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   buffer+=decoder.decode(value,{stream:true});
   let m:RegExpExecArray|null;
   while((m=/\r?\n\r?\n/.exec(buffer))){const raw=buffer.slice(0,m.index);buffer=buffer.slice(m.index+m[0].length);await frame(raw);}
   if(buffer.length>2_000_000)throw Error('Zbyt duże zdarzenie SSE');
  }
  buffer+=decoder.decode();if(buffer.trim())await frame(buffer);
  if(!result)throw Error('AI_STREAM_TRUNCATED');
  return result;
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
