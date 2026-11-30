import sharp from 'sharp';
import {join} from 'node:path';
export const runtime='nodejs';
export const dynamic='force-static';
export function generateStaticParams(){return ['180','192','512'].map(size=>({size}))}
export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}){
 const {size}=await params;if(!['180','192','512'].includes(size))return new Response(null,{status:404});
 // Use the exact original logo shared with the RPM Custom admin sidebar.
 // Only the background is newly designed; no logo redrawing or filters.
 const source=join(process.cwd(),'public','rpm-logo.png.png');
 const logo=await sharp(source).trim({threshold:8}).resize({width:378,height:260,fit:'inside',withoutEnlargement:false}).png().toBuffer();
 const background=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
 <defs>
 <linearGradient id="base" x2="1" y2="1"><stop stop-color="#23262b"/><stop offset=".48" stop-color="#101216"/><stop offset="1" stop-color="#090b0e"/></linearGradient>
 <linearGradient id="strand" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#51555a"/><stop offset=".24" stop-color="#272b31"/><stop offset=".8" stop-color="#15181d"/><stop offset="1" stop-color="#373b41"/></linearGradient>
 <pattern id="carbon" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
 <rect width="16" height="16" fill="#121419"/>
 <rect width="8" height="8" fill="url(#strand)"/><rect x="8" y="8" width="8" height="8" fill="url(#strand)"/>
 <rect x="8" width="8" height="8" fill="#20242a"/><rect y="8" width="8" height="8" fill="#20242a"/>
 <path d="M9 0V8M12 0V8M15 0V8M1 8V16M4 8V16M7 8V16" stroke="#363a40" stroke-width=".65"/>
 </pattern>
 <radialGradient id="shade"><stop stop-color="#080a0d" stop-opacity=".85"/><stop offset=".7" stop-color="#080a0d" stop-opacity=".25"/><stop offset="1" stop-color="#080a0d" stop-opacity="0"/></radialGradient>
 <radialGradient id="glow" cx=".97" cy=".98" r=".55"><stop stop-color="#e81942" stop-opacity=".25"/><stop offset="1" stop-color="#e81942" stop-opacity="0"/></radialGradient>
 </defs>
 <rect width="512" height="512" fill="url(#base)"/><rect width="512" height="512" fill="url(#carbon)" opacity=".55"/>
 <rect width="512" height="512" fill="url(#shade)"/><rect width="512" height="512" fill="url(#glow)"/>
 </svg>`;
 const image=await sharp(Buffer.from(background)).composite([{input:logo,gravity:'centre'}]).png().toBuffer();
 const output=await sharp(image).resize(Number(size),Number(size)).png().toBuffer();
 return new Response(new Uint8Array(output),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
}
