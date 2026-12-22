// Read only labelled dimensions from the selected SKU. Never infer port
// sizes from core thickness, model numbers or the product image.
export function intercoolerSpec(name:string){
 if(!/\bintercooler(?:y|a)?\b/i.test(name))return null;
 const core=name.match(/\b(\d{2,4})\s*[x×]\s*(\d{2,4})\s*[x×]\s*(\d{1,3})\s*mm\b/i);
 if(!core)return null;
 const rest=name.slice((core.index??0)+core[0].length);
 const ports=rest.match(/\b(\d{2,3})\s*mm\s*(?:wlot\s*(?:&|i|\/)\s*wylot|inlet\s*(?:&|and|\/)\s*outlet)\b/i)
  ??rest.match(/\b(?:wlot\s*(?:&|i|\/)\s*wylot|inlet\s*(?:&|and|\/)\s*outlet)\s*:?\s*(\d{2,3})\s*mm\b/i);
 return {dimensions:core.slice(1).join('×')+' mm',ports:ports?.[1]??null};
}
