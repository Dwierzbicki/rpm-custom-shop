import type {ItbParams} from "./itb-design";
type History={past:ItbParams[];present:ItbParams;future:ItbParams[];group?:string;at:number};
type Action={type:"change";value:ItbParams|((p:ItbParams)=>ItbParams);group?:string;at:number}|{type:"restore";value:ItbParams}|{type:"undo"|"redo"};
export function initialHistory(p:Readonly<ItbParams>):History{return {past:[],present:{...p},future:[],at:0};}
export function historyReducer(h:History,a:Action):History{
 if(a.type==="restore")return initialHistory(a.value);
 if(a.type==="undo"){if(!h.past.length)return h;return {past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future],at:0};}
 if(a.type==="redo"){if(!h.future.length)return h;return {past:[...h.past,h.present].slice(-100),present:h.future[0],future:h.future.slice(1),at:0};}
 if(a.type!=="change")return h;
 const next=typeof a.value==="function"?a.value(h.present):a.value;
 if(Object.keys(next).every(k=>next[k as keyof ItbParams]===h.present[k as keyof ItbParams]))return h;
 const grouped=!!a.group&&h.group===a.group&&a.at-h.at<350&&!h.future.length;
 return {past:grouped?h.past:[...h.past,h.present].slice(-100),present:next,future:[],group:a.group,at:a.at};
}
