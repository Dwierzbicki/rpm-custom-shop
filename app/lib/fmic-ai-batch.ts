export const researchBatchSize=5;
export type BatchProgress={total:number;attempted:number;review:number;specs:number;rejected:number;current:string|null;stopped:boolean};
export function selectResearchBatch(skus:readonly string[],available:readonly string[],remaining:number){
 const allowed=new Set(available);
 return [...new Set(skus)].filter(sku=>allowed.has(sku)).slice(0,Math.max(0,Math.min(researchBatchSize,Math.floor(remaining))));
}
/** One request at a time; stop on any uncertain or failed response. No retry. */
export async function runResearchBatch(skus:readonly string[],run:(sku:string)=>Promise<string>,shouldStop:()=>boolean,onProgress:(value:BatchProgress)=>void){
 const unique=[...new Set(skus)];
 if(!unique.length||unique.length>researchBatchSize)throw Error('Nieprawidłowa partia');
 let p:BatchProgress={total:unique.length,attempted:0,review:0,specs:0,rejected:0,current:null,stopped:false};
 const emit=()=>onProgress({...p});
 emit();
 try{
  for(const sku of unique){
   if(shouldStop()){p.stopped=true;break}
   p.current=sku;emit();
   const phase=await run(sku);
   p.attempted++;
   if(phase==='review')p.review++;
   else if(phase==='specs')p.specs++;
   else if(phase==='rejected')p.rejected++;
   else throw Error('Niepotwierdzony wynik — partia zatrzymana');
   p.current=null;emit();
  }
 }catch(e){p.stopped=true;throw e}
 finally{p.current=null;emit()}
 return p;
}
