import {surfacePlan} from './surface-plan.mjs';
export function projectPlan(positions,p){
 if(p.strategy!=='sequence')return surfacePlan(positions,p);
 const a=surfacePlan(positions,{...p,strategy:'rough'});
 const b=surfacePlan(positions,{...p,strategy:'ball',diameter:p.finishDiameter,step:p.finishStep,feed:p.finishFeed,plunge:p.finishPlunge});
 const start=b.segments[0].a,end=a.segments.at(-1).b;
 const bridge={a:end,b:start,rapid:true,diameter:p.finishDiameter,tool:'ball'};
 const segments=[...a.segments.map(s=>({...s,operation:1})),{...bridge,operation:2},...b.segments.map(s=>({...s,operation:2}))];
 const codeA=a.gcode.trimEnd().split('\n'),codeB=b.gcode.trimEnd().split('\n');
 if(codeA.at(-1)!=='M30'||codeB.at(-1)!=='M30')throw Error('Nieprawidłowy program operacji.');
 codeA.pop();
 return {...a,strategy:'sequence',segments,rows:a.rows+b.rows,cutDistance:a.cutDistance+b.cutDistance,operations:[{name:'Zgrubna Z-level',tool:'flat',diameter:p.diameter,layers:a.layers},{name:'Wykańczanie kuliste',tool:'ball',diameter:p.finishDiameter,layers:1}],gcode:['(OPERATION 1 - FLAT)',...codeA,'(OPERATION 2 - BALL - SIMULATION TOOL CHANGE ONLY)',...codeB].join('\n')+'\n'};
}
export function activeSegment(segments,timeline,time){
 if(!segments.length)return null;
 let lo=0,hi=segments.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(timeline.ends[m]<time)lo=m+1;else hi=m;}
 return segments[lo];
}
