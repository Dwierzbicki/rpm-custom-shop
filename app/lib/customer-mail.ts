import {LINK_MINUTES} from './native-auth-security';
import {customerMailTemplate,type CustomerMailKind,type CustomerMailLanguage,type CustomerNoticeKind} from './customer-mail-template';
export function customerMailReady(){
 return process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'&&process.env.EMAIL_PRODUCTION_VERIFIED==='1'&&!!process.env.RESEND_API_KEY&&/@rpmcustom\.pl(?:>|$)/i.test((process.env.EMAIL_FROM??'').trim());
}
export async function sendCustomerLink(email:string,token:string,kind:Extract<CustomerMailKind,'register'|'reset'>='register',language:CustomerMailLanguage='pl'){
 if(!customerMailReady())throw Error('Customer email unavailable');
 const message=customerMailTemplate(kind,language,token,LINK_MINUTES);
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],...message}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Customer email rejected');
}

export async function sendCustomerNotice(email:string,kind:CustomerNoticeKind,language:CustomerMailLanguage='pl'){
 if(!customerMailReady())throw Error('Customer email unavailable');
 const message=customerMailTemplate(kind,language,null);
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],...message}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Customer notification rejected');
}
