import sharp from 'sharp';
export const runtime='nodejs';
export const dynamic='force-static';
export function generateStaticParams(){return ['180','192','512'].map(size=>({size}))}
export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}){
 const {size}=await params;if(!['180','192','512'].includes(size))return new Response(null,{status:404});
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#101216"/><rect x="112" y="142" width="288" height="228" rx="32" fill="#20242c" stroke="#424751" stroke-width="4"/><path d="M142 183H370" stroke="#dc2642" stroke-width="8" stroke-linecap="round"/><g fill="#fff" transform="translate(145 215)"><path d="M0 0H43Q65 0 65 24Q65 43 48 48L70 78H46L26 49H20V78H0ZM20 18V32H40Q45 32 45 25Q45 18 40 18Z"/><path d="M79 0H123Q145 0 145 26Q145 51 123 51H99V78H79ZM99 18V33H121Q125 33 125 26Q125 18 121 18Z"/><path d="M157 0H176L192 34L208 0H227V78H207V38L192 66L177 38V78H157Z"/></g><path d="M169 325H343" stroke="#dc2642" stroke-width="8" stroke-linecap="round"/></svg>';
 const image=await sharp(Buffer.from(svg)).resize(Number(size),Number(size)).png().toBuffer();
 return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
}
