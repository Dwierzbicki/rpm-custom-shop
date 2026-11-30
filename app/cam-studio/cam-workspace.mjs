export const FLAT_TOOLS=[2,3,4,6,8,10,12,16].map(diameter=>({id:'flat-'+diameter,diameter,name:'Frez płaski Ø '+diameter+' mm'}));
export const DEFAULT_MACHINE={name:'Profil własny',x:300,y:200,z:120,rapid:1500};
export function checkTravel(p,m){
 if(![m.x,m.y,m.z,m.rapid].every(v=>Number.isFinite(v)&&v>0))throw Error('Uzupełnij dodatnie zakresy osi i posuw szybki maszyny.');
 if(p.width>m.x||p.length>m.y||p.height+p.clearance>m.z)throw Error('Półfabrykat lub wysokość bezpieczna przekracza zadeklarowany zakres osi maszyny.');
}
export function makeTimeline(segments,p,rapid){
 let seconds=0;
 const ends=segments.map(s=>{const d=Math.hypot(...s.b.map((v,i)=>v-s.a[i]));const vertical=s.a[0]===s.b[0]&&s.a[1]===s.b[1];seconds+=60*d/(s.rapid?rapid:vertical?p.plunge:p.feed);return seconds;});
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
