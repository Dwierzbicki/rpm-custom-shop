import {NextRequest,NextResponse} from 'next/server';
import {verifySiteSession,SITE_COOKIE,isRoadAssistance,isAdminPath,isPublicSocialArtwork,isPublicManifoldPage} from './app/lib/site-lock';
const COOKIE='rpm_admin_session';
async function sign(value:string,secret:string){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export async function middleware(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==='/api/health'&&(request.method==='GET'||request.method==='HEAD'))return NextResponse.next();
 if(path==='/sitemap.xml'&&(request.method==='GET'||request.method==='HEAD'))return NextResponse.next();
 if(isPublicSocialArtwork(path,request.method)||isPublicManifoldPage(path,request.method))return NextResponse.next();
 // Only non-sensitive PWA metadata and artwork are publicly accessible.
 if((request.method==='GET'||request.method==='HEAD')&&['/rpm-office.webmanifest','/rpm-office-sw.js','/office-assets/icon/180','/office-assets/icon/192','/office-assets/icon/512'].includes(path))return NextResponse.next();
 const username=process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD;
 if(process.env.SITE_LOCK_ENABLED==='1'&&!isRoadAssistance(path)&&path!=='/site-access'){
  const gateUser=process.env.SITE_LOCK_USERNAME??username,gatePassword=process.env.SITE_LOCK_PASSWORD??password,gateSecret=process.env.ADMIN_SESSION_SECRET;
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
  if(!gateUser||!gatePassword||!gateSecret||gateSecret.length<32)return new NextResponse('Site access not configured',{status:503,headers});
  if(!(await verifySiteSession(request.cookies.get(SITE_COOKIE)?.value??'',gateSecret,gateUser,gatePassword))){
   if(path.startsWith('/api/')||path.startsWith('/_next/')||request.headers.get('sec-fetch-dest')&&request.headers.get('sec-fetch-dest')!=='document'&&request.headers.get('sec-fetch-dest')!=='empty')return new NextResponse('Site access required',{status:401,headers});
   const url=new URL('/site-access',request.url);url.searchParams.set('next',path+request.nextUrl.search);const response=path==='/'&&(request.method==='GET'||request.method==='HEAD')?NextResponse.rewrite(url):NextResponse.redirect(url);for(const [k,v] of Object.entries(headers))response.headers.set(k,v);return response;
  }
  if(!isAdminPath(path)){const response=NextResponse.next();for(const [k,v] of Object.entries(headers))response.headers.set(k,v);return response;}
 }
 if(!isAdminPath(path))return NextResponse.next();
 const secret=process.env.ADMIN_SESSION_SECRET;
 if(!username||!password||!secret||secret.length<32)return new NextResponse('Admin unavailable: configure ADMIN_USERNAME, ADMIN_PASSWORD and ADMIN_SESSION_SECRET (32+ characters).',{status:503});
 const token=request.cookies.get(COOKIE)?.value??'';
 let authenticated=false;
 const parts=token.split('.');
 if(parts.length===2&&/^\d{10,13}$/.test(parts[0])&&/^[a-f0-9]{64}$/.test(parts[1])){
  const expires=Number(parts[0]);
  if(expires>Date.now()&&expires<Date.now()+86400001){
   const expected=await sign(parts[0]+':'+username+':'+password,secret);
   let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^parts[1].charCodeAt(i);
   authenticated=diff===0;
  }
 }
 if(path==='/admin/login'||path==='/api/admin/login'){
  if(authenticated&&path==='/admin/login')return NextResponse.redirect(new URL(request.nextUrl.searchParams?.get('next')==='/admin/office'?'/admin/office':'/admin/overview',request.url));
  return NextResponse.next();
 }
 if(!authenticated){
  if(path.startsWith('/api/'))return NextResponse.json({error:'Wymagane logowanie administratora'},{status:401});
  const url=new URL('/admin/login',request.url);
  if(path==='/admin/office')url.searchParams.set('next','/admin/office');
  return NextResponse.redirect(url);
 }
 return NextResponse.next();
}
export const config={matcher:['/:path*']};
