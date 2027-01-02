import {NextRequest,NextResponse} from 'next/server';
import {verifySiteSession,SITE_COOKIE,isRoadAssistance,isAdminPath,isPublicSocialArtwork,isPublicManifoldPage,isPublicManifoldInquiry} from './app/lib/site-lock';
import {adminConfig,adminCredentialKey,ADMIN_COOKIE} from './app/lib/admin-session-security';
import {verifyAdminSession} from './app/lib/admin-session-db';
import {trustedOrigin} from './app/lib/native-auth-security';
import {resolveMotoLabAccess} from './app/lib/motolab-access';
import {SESSION_COOKIE} from './app/lib/native-auth-security';
import {availabilityEnabled,isStorefrontPath,isStorefrontAsset} from './app/lib/shop-availability';
import {publicShopAvailability} from './app/lib/shop-availability-db';
import {closedShopResponse,closedShopApi} from './app/lib/shop-closed-page';
import type {MotoLabToolId} from './app/lib/motolab-tools';
const motoLabRoutes: [string,MotoLabToolId][] = [
 ['/power-guides','power'], ['/cr-calculator','cr'], ['/itb-designer','itb'],
 ['/engine-hardware','hardware'], ['/tube-cut-designer','tube'], ['/cam-studio','cam'],
 ['/api/power-guides','power'], ['/api/cr-reference-model','cr'], ['/api/motolab-dyno','power'],
 ['/api/catalog/fmic/build-discovery','power'], ['/api/catalog/fmic/build-quote','power']
];
async function motoLabGate(request:NextRequest):Promise<NextResponse|null>{
 const path=request.nextUrl.pathname;
 if(path==='/'&&request.nextUrl.searchParams.get('power-guides')==='1'&&(request.method==='GET'||request.method==='HEAD')){
  const canonical=new URL('/power-guides',request.url);canonical.search=request.nextUrl.search;canonical.searchParams.delete('power-guides');
  return privateResponse(NextResponse.redirect(canonical,307));
 }
 const route=motoLabRoutes.find(([prefix])=>path===prefix||path.startsWith(prefix+'/'));
 if(!route)return null;
 const access=await resolveMotoLabAccess(request.cookies.get(SESSION_COOKIE)?.value,route[1]);
 if(access.allowed)return privateResponse(NextResponse.next());
 if(access.reason==='unavailable')return new NextResponse('MotoLab unavailable',{status:503,headers:privateHeaders});
 if(path.startsWith('/api/')||path.startsWith('/itb-designer/api/'))return NextResponse.json({error:'Wymagane logowanie'},{status:401,headers:privateHeaders});
 const login=new URL('/login',request.url);login.searchParams.set('next',path+request.nextUrl.search);
 return privateResponse(NextResponse.redirect(login,303));
}
const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
function privateResponse(response:NextResponse){for(const [k,v] of Object.entries(privateHeaders))response.headers.set(k,v);return response;}
function isPrivateStorePath(path:string){
 return ['/motolab/access','/account','/login','/register','/forgot-password','/reset-password','/garage','/koszyk','/checkout','/site-access','/api/account','/api/auth'].some(prefix=>path===prefix||path.startsWith(prefix+'/'));
}
export async function middleware(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==='/api/health'&&(request.method==='GET'||request.method==='HEAD'))return NextResponse.next();
 if(path==='/sitemap.xml'&&(request.method==='GET'||request.method==='HEAD'))return NextResponse.next();
 if(isPublicSocialArtwork(path,request.method)||isPublicManifoldPage(path,request.method)||isPublicManifoldInquiry(path,request.method))return NextResponse.next();
 // Only the intended storefront is released by the admin switch; legacy pilot protection
 // stays in force for admin, other tools and sensitive endpoints.
 let releasedStorefront=false;
 if(availabilityEnabled()&&!isAdminPath(path)&&!isRoadAssistance(path)){
  if(isStorefrontPath(path)){
   const state=await publicShopAvailability();
   if(!state.shopEnabled){
    if((path==='/'||path==='/api/community')&&['GET','HEAD'].includes(request.method))return privateResponse(NextResponse.next());
    if(path.startsWith('/api/')||!['GET','HEAD'].includes(request.method))return closedShopApi();
    return closedShopResponse(state.configuratorEnabled,request.method,path==='/');
   }
   releasedStorefront=true;
  }else if(isStorefrontAsset(path,request.method)){
   // Public files are safe to serve in either mode, and admin assets must stay available.
   return NextResponse.next();
  }
 }
 // Only non-sensitive PWA metadata and artwork are publicly accessible.
 if((request.method==='GET'||request.method==='HEAD')&&['/rpm-office.webmanifest','/rpm-office-sw.js','/office-assets/icon/180','/office-assets/icon/192','/office-assets/icon/512'].includes(path))return NextResponse.next();
 const username=process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD;
 if(process.env.SITE_LOCK_ENABLED==='1'&&!releasedStorefront&&!isRoadAssistance(path)&&path!=='/site-access'){
  const gateUser=process.env.SITE_LOCK_USERNAME??username,gatePassword=process.env.SITE_LOCK_PASSWORD??password,gateSecret=process.env.ADMIN_SESSION_SECRET;
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
  if(!gateUser||!gatePassword||!gateSecret||gateSecret.length<32)return new NextResponse('Site access not configured',{status:503,headers});
  if(!(await verifySiteSession(request.cookies.get(SITE_COOKIE)?.value??'',gateSecret,gateUser,gatePassword))){
   if(path.startsWith('/api/')||path.startsWith('/_next/')||request.headers.get('sec-fetch-dest')&&request.headers.get('sec-fetch-dest')!=='document'&&request.headers.get('sec-fetch-dest')!=='empty')return new NextResponse('Site access required',{status:401,headers});
   const url=new URL('/site-access',request.url);url.searchParams.set('next',path+request.nextUrl.search);const response=path==='/'&&(request.method==='GET'||request.method==='HEAD')?NextResponse.rewrite(url):NextResponse.redirect(url);for(const [k,v] of Object.entries(headers))response.headers.set(k,v);return response;
  }
  if(!isAdminPath(path)){const response=(await motoLabGate(request))??NextResponse.next();for(const [k,v] of Object.entries(headers))response.headers.set(k,v);return response;}
 }
 if(!isAdminPath(path)){
  const gate=await motoLabGate(request);if(gate)return gate;
  if(isPrivateStorePath(path))return privateResponse(NextResponse.next());
  const response=NextResponse.next();
  // Public APIs are machine endpoints, never search landing pages. Preserve their caching policy.
  if(path==='/api'||path.startsWith('/api/'))response.headers.set('X-Robots-Tag','noindex, nofollow');
  return response;
 }
 const config=adminConfig();
 if(!config)return new NextResponse('Admin unavailable',{status:503,headers:privateHeaders});
 // Central write boundary for all admin APIs, including legacy handlers.
 if((path==='/api/admin'||path.startsWith('/api/admin/'))&&!['GET','HEAD','OPTIONS'].includes(request.method)&&!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers:privateHeaders});
 let authenticated=false;
 try{authenticated=await verifyAdminSession(request.cookies.get(ADMIN_COOKIE)?.value,adminCredentialKey(config))}
 catch{return new NextResponse('Admin unavailable',{status:503,headers:privateHeaders})}
 if(path==='/admin/login'||path==='/api/admin/login'){
  if(authenticated&&path==='/admin/login')return privateResponse(NextResponse.redirect(new URL(request.nextUrl.searchParams?.get('next')==='/admin/office'?'/admin/office':'/admin/overview',request.url)));
  return privateResponse(NextResponse.next());
 }
 if(!authenticated){
  if(path.startsWith('/api/'))return NextResponse.json({error:'Wymagane logowanie administratora'},{status:401,headers:privateHeaders});
  const url=new URL('/admin/login',request.url);
  if(path==='/admin/office')url.searchParams.set('next','/admin/office');
  return privateResponse(NextResponse.redirect(url));
 }
 const response=privateResponse(NextResponse.next());
 if(path==='/admin-homepage-preview'){response.headers.set('X-Frame-Options','SAMEORIGIN');response.headers.set('Content-Security-Policy',"frame-ancestors 'self'");}
 return response;
}
export const config={matcher:['/:path*'],runtime:'nodejs'};
