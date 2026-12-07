import {LINK_MINUTES} from './native-auth-security';
export function customerMailReady(){
 return process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'&&process.env.EMAIL_PRODUCTION_VERIFIED==='1'&&!!process.env.RESEND_API_KEY&&/@rpmcustom\.pl(?:>|$)/i.test((process.env.EMAIL_FROM??'').trim());
}
export async function sendCustomerLink(email:string,token:string){
 if(!customerMailReady())throw Error('Customer email unavailable');
 // Fragment keeps bearer token out of HTTP request URLs and server access logs.
 const url='https://rpmcustom.pl/login#setup='+token;
 const message='Ustaw lub zmień hasło do konta RPM Custom. Link jest jednorazowy i ważny '+LINK_MINUTES+' minut. Jeśli nie prosisz o zmianę, zignoruj wiadomość.';
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],subject:'RPM Custom — ustawienie hasła',text:message+'\n'+url,html:'<p>'+message+'</p><p><a href="'+url+'">Ustaw hasło</a></p>'}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Customer email rejected');
}
