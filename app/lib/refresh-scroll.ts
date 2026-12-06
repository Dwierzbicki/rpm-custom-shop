import {listingHistoryKey} from './listing-history';

/** Runs before hydration so the catalogue cannot restore a stale scroll offset. */
export const refreshScrollScript = String.raw`(function () {
 var w=window,p=w.performance;
 var navigation=p.getEntriesByType&&p.getEntriesByType('navigation')[0];
 var isReload=navigation?navigation.type==='reload':p.navigation&&p.navigation.type===1;
 if(!isReload||/^\/admin(?:\/|$)/.test(w.location.pathname))return;

 var history=w.history,state=history.state,key=${JSON.stringify(listingHistoryKey)};
 // Power Builder manages scroll restoration for its wizard.
 var restoreAuto=history.scrollRestoration==='auto'&&w.location.pathname!=='/power-guides';
 if(restoreAuto)history.scrollRestoration='manual';
 if(state&&state[key]&&typeof state[key]==='object'){
  try{
   history.replaceState(Object.assign({},state,{[key]:Object.assign({},state[key],{scrollY:0})}),'');
  }catch(_){}
 }

 w.addEventListener('pageshow',function(event){
  if(!event.persisted)w.requestAnimationFrame(function(){
   w.scrollTo({top:0,left:0,behavior:'instant'});
   if(restoreAuto)history.scrollRestoration='auto';
  });
 },{once:true});
})();`;
