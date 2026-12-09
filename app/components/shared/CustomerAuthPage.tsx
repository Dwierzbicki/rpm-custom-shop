'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {authReturnPath,authPageHref,MOTOLAB_TOOLS} from '../../lib/motolab-tools';
import {ACCOUNT_TERMS_VERSION} from '../../lib/account-terms';
import {ArrowLeft,ArrowRight,CheckCircle2,Eye,EyeOff,KeyRound,LockKeyhole,Mail,ShieldCheck,UserRound} from 'lucide-react';
import StandaloneStorefrontHeader from '../storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../storefront/StorefrontFooter';
import {useStorefrontLanguage} from '../storefront/hooks/useStorefrontLanguage';
import '../../styles/customer-account.css';
type Mode='login'|'register'|'reset'|'setup';
export default function CustomerAuthPage({initialMode,initialNext=null}:{initialMode:Exclude<Mode,'setup'>;initialNext?:string|null}){
 const {lang}=useStorefrontLanguage(),en=lang==='en',tr=(pl:string,english:string)=>en?english:pl;
 const [mode,setMode]=useState<Mode>(initialMode),[email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[visible,setVisible]=useState(false),[availability,setAvailability]=useState<{enabled:boolean;mailReady:boolean}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0),[setupEmail,setSetupEmail]=useState(''),[setupError,setSetupError]=useState(''),[requiresTerms,setRequiresTerms]=useState(false),[acceptedTerms,setAcceptedTerms]=useState(false);
 const token=useRef(''),inFlight=useRef(false);
 const next=authReturnPath(initialNext);
 const tool=MOTOLAB_TOOLS.find(t=>next?.split(/[?#]/)[0]===t.href||next?.startsWith(t.href+'/'));
 const authHref=(path:'/login'|'/register'|'/forgot-password')=>authPageHref(path,next);
 useEffect(()=>{const t=new URLSearchParams(location.hash.slice(1)).get('setup');if(t){token.current=t;setMode('setup');history.replaceState(null,'',location.pathname+location.search)}},[]);
 useEffect(()=>{const c=new AbortController();setAvailability(null);fetch('/api/auth/native',{cache:'no-store',signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(!c.signal.aborted)setAvailability({enabled:d.enabled===true,mailReady:d.mailReady===true})}).catch(()=>{if(!c.signal.aborted)setAvailability({enabled:false,mailReady:false})});return()=>c.abort()},[retry]);
 const needsMail=mode==='register'||mode==='reset';
 useEffect(()=>{if(mode!=='setup'||!token.current)return;const c=new AbortController();setSetupError('');fetch('/api/auth/native',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:c.signal,body:JSON.stringify({action:'inspect',token:token.current})}).then(async r=>{const d=await r.json();if(!r.ok||typeof d.email!=='string')throw Error(d.error??'Nie udało się sprawdzić linku.');if(!c.signal.aborted){setSetupEmail(d.email);setRequiresTerms(d.requiresTerms===true);setAcceptedTerms(false)}}).catch(e=>{if(!c.signal.aborted)setSetupError(e.message||'Nie udało się sprawdzić linku.')});return()=>c.abort()},[mode,retry]);
 const serviceReady=!!availability?.enabled&&(!needsMail||availability.mailReady);
 const ready=serviceReady&&(mode!=='setup'||!!setupEmail&&!setupError&&(!requiresTerms||acceptedTerms));
 const title=mode==='login'?tr('Witaj ponownie','Welcome back'):mode==='register'?tr('Dołącz do My RPM','Join My RPM'):mode==='reset'?tr('Odzyskaj dostęp','Recover access'):tr('Ustaw nowe hasło','Set your password');
 const subtitle=mode==='login'?tr('Miło Cię widzieć! Zaloguj się do swojego konta.','Good to see you! Sign in to your account.'):mode==='register'?tr('Podaj e-mail, a my wyślemy Ci link do utworzenia konta.','Enter your email and we’ll send you a link to create your account.'):mode==='reset'?tr('Wyślemy jednorazowy link do ustawienia nowego hasła.','We will send a one-time password reset link.'):tr('Wybierz długie, unikalne hasło. Zmiana hasła zakończy poprzednie sesje.','Choose a long, unique password. Changing it revokes previous sessions.');
 const clearPasswords=()=>{setPassword('');setConfirm('');setVisible(false)};
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||inFlight.current)return;
  setError('');setMessage('');
  if(mode==='setup'&&password!==confirm){setError(tr('Hasła muszą być identyczne.','Passwords must match.'));return}
  inFlight.current=true;setBusy(true);
  try{
   const action=mode==='login'?'login':mode==='setup'?'setup':'link';
   const body=action==='login'?{action,email:String(new FormData(e.currentTarget).get('email')??email).trim(),password:String(new FormData(e.currentTarget).get('password')??password),language:lang,next}:action==='setup'?{action,token:token.current,name,password,confirm,language:lang,termsVersion:acceptedTerms?ACCOUNT_TERMS_VERSION:undefined}:{action,email,purpose:mode,language:lang};
   const r=await fetch('/api/auth/native',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
   const d=await r.json();if(!r.ok)throw Error(d.error??tr('Nie udało się wykonać operacji.','The request could not be completed.'));
   if(action==='login'){clearPasswords();location.replace(authReturnPath(d.next)??next??'/account');return}
   if(action==='setup'){token.current='';setEmail(setupEmail);setSetupEmail('');clearPasswords();setMode('login');setMessage(tr('Hasło zostało ustawione. Możesz się zalogować.','Your password is ready. You can now sign in.'))}
   else setMessage(tr('Sprawdź skrzynkę pocztową oraz spam. Jeśli wiadomość została wysłana, link będzie ważny 30 minut.','Check your inbox and spam folder. If sent, the link is valid for 30 minutes.'));
  }catch(e){setError(e instanceof Error?e.message:tr('Błąd połączenia.','Connection error.'))}
  finally{inFlight.current=false;setBusy(false)}
 }
 return <><StandaloneStorefrontHeader/><main className="rpm-auth-page">
  <div className="rpm-auth-shell">
   <section className="rpm-auth-content" aria-labelledby="rpm-auth-heading">
    <div className="rpm-auth-mobile-brand"><span className="rpm-auth-monogram"><UserRound size={25} aria-hidden="true"/></span><strong>My RPM</strong></div>
    {mode!=='setup'&&<nav className="rpm-auth-nav" aria-label={tr('Dostęp do konta','Account access')}>
      <Link href={authHref('/login')} aria-current={mode==='login'?'page':undefined}>{tr('Zaloguj się','Sign in')}</Link>
      <Link href={authHref('/register')} aria-current={mode==='register'?'page':undefined}>{tr('Załóż konto','Create account')}</Link>
    </nav>}
    <header className="rpm-auth-heading"><h1 id="rpm-auth-heading">{title}</h1><p>{subtitle}</p>{next&&<p role="status">{tr('Po zalogowaniu wrócisz do: ','After signing in you will return to: ')}<strong>{tool?.name??'MotoLab'}</strong></p>}</header>
    
    <>
     <form className="rpm-auth-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy||availability!==null&&!serviceReady||mode==='setup'&&!setupEmail}>
       {mode!=='setup'&&<label htmlFor="rpm-auth-email">{tr('Adres e-mail','Email address')}<div className="rpm-auth-input"><Mail size={18} aria-hidden="true"/><input id="rpm-auth-email" name="email" type="email" autoComplete={mode==='login'?'username':'email'} autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" required maxLength={254} placeholder="np. kierowca@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></div></label>}
       {mode==='setup'&&<label htmlFor="rpm-auth-verified-email">{tr('Potwierdzony adres e-mail','Verified email address')}<div className="rpm-auth-input"><Mail size={18} aria-hidden="true"/><input id="rpm-auth-verified-email" name="username" type="email" autoComplete="username" readOnly value={setupEmail} placeholder={tr('Sprawdzamy adres…','Checking email…')}/></div></label>}
       {mode==='setup'&&<label htmlFor="rpm-auth-name">{tr('Imię (opcjonalnie)','First name (optional)')}<div className="rpm-auth-input"><UserRound size={18} aria-hidden="true"/><input id="rpm-auth-name" name="name" autoComplete="given-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></div></label>}
       {(mode==='login'||mode==='setup')&&<><label htmlFor="rpm-auth-password">{tr('Hasło','Password')}<div className="rpm-auth-input"><KeyRound size={18} aria-hidden="true"/><input id="rpm-auth-password" name="password" type={visible?'text':'password'} required autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='setup'?15:undefined} maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="rpm-auth-eye" aria-label={visible?tr('Ukryj hasło','Hide password'):tr('Pokaż hasło','Show password')} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
       {mode==='setup'&&<><label htmlFor="rpm-auth-confirm">{tr('Powtórz hasło','Confirm password')}<div className="rpm-auth-input"><LockKeyhole size={18} aria-hidden="true"/><input id="rpm-auth-confirm" name="confirm" required type={visible?'text':'password'} autoComplete="new-password" minLength={15} maxLength={256} value={confirm} onChange={e=>setConfirm(e.target.value)}/></div></label><p className="rpm-auth-hint">{tr('Minimum 15 znaków. Użyj unikalnej frazy lub menedżera haseł.','At least 15 characters. Use a unique passphrase or password manager.')}</p></>}</>}
       {mode==='login'&&<Link className="rpm-auth-forgot" href={authHref('/forgot-password')}>{tr('Nie pamiętasz hasła?','Forgot your password?')}</Link>}
       {mode==='register'&&<p className="rpm-auth-hint">{tr('Przed założeniem konta zapoznaj się z ','Before creating an account, read the ')}<Link href="/informacje#regulamin-konta" target="_blank" rel="noopener noreferrer">{tr('regulaminem My RPM','My RPM terms')}</Link>{tr(' i ',' and ')}<Link href="/informacje#dane-osobowe" target="_blank" rel="noopener noreferrer">{tr('informacją o prywatności','privacy information')}</Link>.</p>}
       {mode==='setup'&&requiresTerms&&<label className="rpm-auth-consent"><input type="checkbox" required checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)}/><span>{tr('Akceptuję ','I accept the ')}<Link href="/informacje#regulamin-konta" target="_blank" rel="noopener noreferrer">{tr('regulamin konta My RPM','My RPM account terms')}</Link>. {tr('Zapoznałem się z ','I have read the ')}<Link href="/informacje#dane-osobowe" target="_blank" rel="noopener noreferrer">{tr('informacją o przetwarzaniu danych','privacy information')}</Link>.</span></label>}
       <button className="rpm-auth-submit" type="submit" disabled={!ready||busy}>{busy?tr('Przetwarzanie…','Processing…'):mode==='login'?tr('Zaloguj się','Sign in'):mode==='setup'?tr('Zapisz hasło','Save password'):tr('Wyślij link e-mail','Send email link')}<ArrowRight size={18} aria-hidden="true"/></button>
      </fieldset>
     </form>
     {availability!==null&&!serviceReady&&<div className="rpm-auth-alert" role="status"><ShieldCheck size={20} aria-hidden="true"/><div><strong>{availability.enabled?tr('Poczta aktywacyjna niedostępna','Activation email unavailable'):tr('Konta jeszcze nieaktywne','Accounts not yet available')}</strong><p>{tr('Funkcja będzie wkrótce dostępna. Możesz nadal przeglądać sklep.','Coming soon. You can still browse the shop.')}</p><button className="rpm-auth-inline" type="button" onClick={()=>setRetry(x=>x+1)}>{tr('Sprawdź ponownie','Check again')}</button></div></div>}
     {mode==='setup'&&setupError&&<div className="rpm-auth-alert rpm-auth-error" role="alert"><div>{setupError}<p><Link href={authHref('/register')}>{tr('Poproś o nowy link','Request a new link')}</Link></p><button className="rpm-auth-inline" type="button" onClick={()=>setRetry(x=>x+1)}>{tr('Spróbuj ponownie','Try again')}</button></div></div>}
     {error&&<div className="rpm-auth-alert rpm-auth-error" role="alert">{error}</div>}
     {message&&<div className="rpm-auth-alert rpm-auth-success" role="status"><CheckCircle2 size={20} aria-hidden="true"/><p>{message}</p></div>}
    </>
    {mode!=='login'&&<Link className="rpm-auth-return" href={authHref('/login')}><ArrowLeft size={16} aria-hidden="true"/>{tr('Wróć do logowania','Back to sign in')}</Link>}
    <div className="rpm-auth-bottom"><p><ShieldCheck size={15} aria-hidden="true"/>{tr('Bezpieczne logowanie do My RPM','Secure My RPM sign-in')}</p><Link className="rpm-auth-shop" href="/sklep"><ArrowLeft size={16} aria-hidden="true"/>{tr('Wróć do sklepu','Back to shop')}</Link><Link href="/informacje#dane-osobowe">{tr('Informacje o danych osobowych','Personal data information')}</Link></div>
   </section>
  </div>
 </main><StorefrontFooter lang={lang}/></>
}
