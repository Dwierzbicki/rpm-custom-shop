import {createHmac,timingSafeEqual} from 'node:crypto';
export const ADMIN_COOKIE='rpm_admin_session';
export const ADMIN_SECONDS=12*3600;
export const adminCookie=()=>({httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/',maxAge:ADMIN_SECONDS});
export function adminConfig(env:NodeJS.ProcessEnv=process.env){
 const username=env.ADMIN_USERNAME,password=env.ADMIN_PASSWORD,secret=env.ADMIN_SESSION_SECRET,totp=env.ADMIN_TOTP_SECRET?.trim().toUpperCase()??'';
 if(!username||!password||!secret||secret.length<32||env.ADMIN_TOTP_REQUIRED==='1'&&!totp||totp&&!decodeBase32(totp))return null;
 return {username,password,secret,totp};
}
export function adminCredentialKey(c:NonNullable<ReturnType<typeof adminConfig>>){
 return createHmac('sha256',c.secret).update(JSON.stringify(['admin-credential-v2',c.username,c.password,c.totp])).digest('hex');
}
export function safeAdminEqual(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
function decodeBase32(raw:string):Buffer|null{
 const value=raw.replace(/=+$/,'');if(!/^[A-Z2-7]{32,128}$/.test(value))return null;const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,buffer=0;const out:number[]=[];
 for(const c of value){buffer=(buffer<<5)|alphabet.indexOf(c);bits+=5;if(bits>=8){bits-=8;out.push((buffer>>bits)&255)}}return Buffer.from(out)
}
export function matchingTotpStep(secret:string,code:unknown,now=Date.now()):number|null{
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;const key=decodeBase32(secret);if(!key)return null;
 const step=Math.floor(now/30000);for(const n of [step,step-1,step+1]){if(n<0)continue;const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(n));const h=createHmac('sha1',key).update(counter).digest(),offset=h[19]&15;const expected=String((h.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');if(safeAdminEqual(code,expected))return n}
 return null
}
