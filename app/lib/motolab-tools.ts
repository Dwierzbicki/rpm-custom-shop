export const MOTOLAB_HOME='/#rpm-motolab';
export const MOTOLAB_TOOLS=[
 {id:'power',name:'Power Builder',href:'/power-guides',pl:'Konfiguracja silnika',en:'Engine configuration'},
 {id:'cr',name:'CR Calculator 2D',href:'/cr-calculator',pl:'Geometria silnika',en:'Engine geometry'},
 {id:'itb',name:'ITB Designer',href:'/itb-designer',pl:'Projektowanie dolotu',en:'Intake design'},
 {id:'hardware',name:'Engine Hardware',href:'/engine-hardware',pl:'Zestawy montażowe silnika',en:'Engine fastener sets'},
 {id:'tube',name:'RPM Fabrication Studio',href:'/tube-cut-designer',pl:'Wzorniki warsztatowe 3D',en:'3D printable workshop jigs'}
] as const;
export type MotoLabToolId=typeof MOTOLAB_TOOLS[number]['id'] | 'cam'; // Archived CAM route remains available by direct URL.

// Only known internal tool paths are accepted as post-login destinations.
export function motoLabReturnPath(value:string|null):string|null{
 if(!value||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(value))return null;
 try{
  const url=new URL(value,'https://rpm.invalid');
  if(url.origin!=='https://rpm.invalid')return null;
  const roots=[...MOTOLAB_TOOLS.map(tool=>tool.href),'/cam-studio'];
  if(url.pathname!=='/motolab/access'&&!roots.some(root=>url.pathname===root||url.pathname.startsWith(root+'/')))return null;
  return url.pathname+url.search+url.hash;
 }catch{return null}
}

export function authReturnPath(value:unknown):string|null{return typeof value==='string'&&value.length<=2048?motoLabReturnPath(value):null;}
export function authPageHref(path:'/login'|'/register'|'/forgot-password',next:unknown){const target=authReturnPath(next);return target?path+'?'+new URLSearchParams({next:target}):path;}
