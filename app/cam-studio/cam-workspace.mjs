export const FLAT_TOOLS=[2,3,4,6,8,10,12,16].map(diameter=>({id:'flat-'+diameter,diameter,name:'Frez płaski Ø '+diameter+' mm'}));
export const DEFAULT_MACHINE={name:'Profil własny',x:300,y:200,z:120,rapid:1500};
export function validateMachine(m){
 if(![m.x,m.y,m.z,m.rapid].every(v=>Number.isFinite(v)&&v>0))throw Error('Uzupełnij dodatnie zakresy osi i posuw szybki maszyny.');
}
export function checkTravel(p,m){
 validateMachine(m);
 if(p.width>m.x||p.length>m.y||p.height+p.clearance>m.z)throw Error('Półfabrykat lub wysokość bezpieczna przekracza zadeklarowany zakres osi maszyny.');
}
export function makeTimeline(segments,p,rapid){
 let seconds=0;
 const ends=segments.map(s=>{const d=Math.hypot(...s.b.map((v,i)=>v-s.a[i]));const vertical=s.a[0]===s.b[0]&&s.a[1]===s.b[1];seconds+=60*d/(s.rapid?rapid:(s.feed??(vertical?p.plunge:p.feed)));return seconds;});
 return {ends,seconds};
}
export function pointAt(segments,timeline,time){
 if(!segments.length)return null;
 let lo=0,hi=segments.length-1;
 const t=Math.max(0,Math.min(timeline.seconds,time));
 while(lo<hi){const m=(lo+hi)>>1;if(timeline.ends[m]<t)lo=m+1;else hi=m;}
 const start=lo?timeline.ends[lo-1]:0,end=timeline.ends[lo],f=end>start?(t-start)/(end-start):1;
 const s=segments[lo];return s.a.map((v,i)=>v+(s.b[i]-v)*f);
}

export function stockFit(size,p){
 if(!size||size.length!==3||!size.every(v=>Number.isFinite(v)&&v>0))return {ok:false,message:'Wczytaj poprawny model 3D.'};
 if(![p.width,p.length,p.height,p.bottom].every(Number.isFinite)||p.width<=0||p.length<=0||p.height<=0||p.bottom<0)return {ok:false,message:'Uzupełnij dodatnie wymiary półfabrykatu i naddatek ≥ 0.'};
 const delta=[p.width-size[0],p.length-size[1],p.height-p.bottom-size[2]];
 if(delta.some(v=>v<0))return {ok:false,message:'Model nie mieści się w półfabrykacie po uwzględnieniu naddatku.',delta};
 return {ok:true,message:'Model mieści się w półfabrykacie.',delta};
}
export function suggestStock(size,bottom){
 if(!size||!size.every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(bottom)||bottom<0)throw Error('Nieprawidłowa geometria lub naddatek.');
 return {width:Math.ceil(size[0]+10),length:Math.ceil(size[1]+10),height:Math.ceil(size[2]+bottom+5)};
}
export function setupIssue(size,p,machine){
 const fit=stockFit(size,p);
 if(!fit.ok)return fit.message;
 if(![p.diameter,p.step,p.clearance,p.feed,p.plunge,p.rpm].every(v=>Number.isFinite(v)&&v>0))return 'Wszystkie parametry narzędzia i ruchu muszą być dodatnie.';
 if(['rough','sequence'].includes(p.strategy)&&(!Number.isFinite(p.stepDown)||p.stepDown<=0||Math.ceil(p.height/p.stepDown)>120||!Number.isFinite(p.allowance)||p.allowance<0))return 'Ustaw dodatni krok Z (maks. 120 warstw) i naddatek ≥ 0.';
 if(p.step>p.diameter)return 'Krok XY nie może przekraczać średnicy frezu.';
 if(p.diameter>=Math.min(p.width,p.length))return 'Frez jest zbyt duży względem półfabrykatu.';
 const nx=Math.ceil(p.width/p.step),ny=Math.ceil(p.length/p.step);
 if(nx>240||ny>240||nx*ny>36000)return 'Siatka jest za gęsta. Zwiększ krok XY.';
 if(p.strategy==='sequence'){
  if(![p.finishDiameter,p.finishStep,p.finishFeed,p.finishPlunge].every(v=>Number.isFinite(v)&&v>0)||p.finishStep>p.finishDiameter||p.finishDiameter>=Math.min(p.width,p.length))return 'Sprawdź średnicę, krok i posuw frezu kulistego.';
  const fx=Math.ceil(p.width/p.finishStep),fy=Math.ceil(p.length/p.finishStep);
  if(fx>240||fy>240||fx*fy>36000)return 'Siatka wykańczania za gęsta. Zwiększ krok.';
 }
 try{checkTravel(p,machine)}catch(e){return e.message;}
 return '';
}
export function formatDuration(seconds){
 if(!Number.isFinite(seconds)||seconds<0)return '—';
 const total=Math.round(seconds),h=Math.floor(total/3600),m=Math.floor(total/60)%60,s=total%60;
 return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
}
