'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {ArrowLeft,ArrowRight,CheckCircle2,Eye,EyeOff,KeyRound,LockKeyhole,Mail,ShieldCheck,UserRound} from 'lucide-react';
import StandaloneStorefrontHeader from '../storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../storefront/StorefrontFooter';
import {useStorefrontLanguage} from '../storefront/hooks/useStorefrontLanguage';
import RpmLoader from './RpmLoader';
import '../../styles/customer-account.css';
type Mode='login'|'register'|'reset'|'setup';
export default function CustomerAuthPage({initialMode}:{initialMode:Exclude<Mode,'setup'>}){
 const {lang}=useStorefrontLanguage(),en=lang==='en',tr=(pl:string,english:string)=>en?english:pl;
 const [mode,setMode]=useState<Mode>(initialMode),[email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[visible,setVisible]=useState(false),[availability,setAvailability]=useState<{enabled:boolean;mailReady:boolean}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const token=useRef(''),inFlight=useRef(false);
 useEffect(()=>{const t=new URLSearchParams(location.hash.slice(1)).get('setup');if(t){token.current=t;setMode('setup');history.replaceState(null,'',location.pathname)}},[]);
 useEffect(()=>{const c=new AbortController();setAvailability(null);fetch('/api/auth/native',{cache:'no-store',signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>setAvailability({enabled:d.enabled===true,mailReady:d.mailReady===true})).catch(()=>{if(!c.signal.aborted)setAvailability({enabled:false,mailReady:false})});return()=>c.abort()},[retry]);
 const needsMail=mode==='register'||mode==='reset';
 const ready=!!availability?.enabled&&(!needsMail||availability.mailReady);
 const title=mode==='login'?tr('Witaj ponownie','Welcome back'):mode==='register'?tr('Dołącz do My RPM','Join My RPM'):mode==='reset'?tr('Odzyskaj dostęp','Recover access'):tr('Ustaw nowe hasło','Set your password');
 const subtitle=mode==='login'?tr('Zaloguj się do swojego konta RPM Custom.','Sign in to your RPM Custom account.'):mode==='register'?tr('Zacznij od potwierdzenia swojego adresu e-mail.','Start by verifying your email address.'):mode==='reset'?tr('Wyślemy jednorazowy link do ustawienia nowego hasła.','We will send a one-time password reset link.'):tr('Wybierz długie, unikalne hasło. Zmiana hasła zakończy poprzednie sesje.','Choose a long, unique password. Changing it revokes previous sessions.');
 const clearPasswords=()=>{setPassword('');setConfirm('');setVisible(false)};
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||inFlight.current)return;
  setError('');setMessage('');
  if(mode==='setup'&&password!==confirm){setError(tr('Hasła muszą być identyczne.','Passwords must match.'));return}
  inFlight.current=true;setBusy(true);
  try{
   const action=mode==='login'?'login':mode==='setup'?'setup':'link';
   const body=action==='login'?{action,email,password}:action==='setup'?{action,token:token.current,name,password,confirm}:{action,email,purpose:mode};
   const r=await fetch('/api/auth/native',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
   const d=await r.json();if(!r.ok)throw Error(d.error??tr('Nie udało się wykonać operacji.','The request could not be completed.'));
   if(action==='login'){clearPasswords();location.assign('/account');return}
   if(action==='setup'){token.current='';clearPasswords();setMode('login');setMessage(tr('Hasło zostało ustawione. Możesz się zalogować.','Your password is ready. You can now sign in.'))}
   else setMessage(tr('Sprawdź skrzynkę pocztową oraz spam. Jeśli wiadomość została wysłana, link będzie ważny 30 minut.','Check your inbox and spam folder. If sent, the link is valid for 30 minutes.'));
  }catch(e){setError(e instanceof Error?e.message:tr('Błąd połączenia.','Connection error.'))}
  finally{inFlight.current=false;setBusy(false)}
 }
 return <><StandaloneStorefrontHeader/><main className="rpm-auth-page">
  <div className="rpm-auth-shell">
   <aside className="rpm-auth-intro">
    <img className="rpm-auth-brand" src="/optimized/logo.webp" alt="RPM Custom" width={1024} height={350}/>
    <div className="rpm-auth-brandline">PERFORMANCE PARTS / ENGINEERING</div>
    <div className="rpm-auth-intro-copy"><span>MY RPM</span><h2>{tr('Twój projekt.','Your build.')}<br/>{tr('Twoje konto.','Your account.')}</h2><p>{tr('Jedno miejsce na Twój profil RPM Custom. Zbudowane z myślą o bezpieczeństwie i prostocie.','One place for your RPM Custom profile. Built for security and simplicity.')}</p></div>
    <div className="rpm-auth-benefits">
     <div><ShieldCheck aria-hidden="true"/><div><strong>{tr('Własne konto RPM','Native RPM account')}</strong><small>{tr('Bez logowania przez zewnętrzne serwisy.','No third-party sign-in.')}</small></div></div>
     <div><Mail aria-hidden="true"/><div><strong>{tr('Potwierdzony e-mail','Verified email')}</strong><small>{tr('Aktywacja przez jednorazowy link.','Activation via a one-time link.')}</small></div></div>
     <div><LockKeyhole aria-hidden="true"/><div><strong>{tr('Kontrola sesji','Session control')}</strong><small>{tr('Możesz zakończyć sesje na wszystkich urządzeniach.','Sign out of all devices.')}</small></div></div>
    </div>
    <Link className="rpm-auth-back" href="/"><ArrowLeft size={16} aria-hidden="true"/>{tr('Wróć do sklepu','Back to shop')}</Link>
   </aside>
   <section className="rpm-auth-content" aria-labelledby="rpm-auth-heading">
    <div className="rpm-auth-mobile-brand"><img src="/optimized/logo.webp" width={1024} height={350} alt="RPM Custom"/></div>
    <nav className="rpm-auth-nav" aria-label={tr('Dostęp do konta','Account access')}>
      <Link href="/login" aria-current={mode==='login'?'page':undefined}>{tr('Zaloguj się','Sign in')}</Link>
      <Link href="/register" aria-current={mode==='register'?'page':undefined}>{tr('Załóż konto','Create account')}</Link>
    </nav>
    <header className="rpm-auth-heading"><span className="rpm-auth-eyebrow">{tr('TWOJE KONTO','YOUR ACCOUNT')}</span><h1 id="rpm-auth-heading">{title}</h1><p>{subtitle}</p></header>
    {mode==='register'&&<div className="rpm-auth-steps" aria-label={tr('Etapy rejestracji','Registration steps')}><span><b>1</b>{tr('E-mail','Email')}</span><span><b>2</b>{tr('Potwierdzenie','Verification')}</span><span><b>3</b>{tr('Hasło','Password')}</span></div>}
    {!availability?<RpmLoader variant="section" lang={lang} title={tr('Sprawdzamy dostępność kont','Checking account availability')}/>:<>
     {!ready&&<div className="rpm-auth-alert" role="status"><ShieldCheck size={20} aria-hidden="true"/><div><strong>{availability.enabled?tr('Poczta aktywacyjna niedostępna','Activation email unavailable'):tr('Konta jeszcze nieaktywne','Accounts not yet available')}</strong><p>{tr('Przygotowujemy bezpieczne uruchomienie. Zakupy bez konta są nadal dostępne.','We are preparing a secure launch. Guest shopping remains available.')}</p><button className="rpm-auth-inline" type="button" onClick={()=>setRetry(x=>x+1)}>{tr('Sprawdź ponownie','Check again')}</button></div></div>}
     <form className="rpm-auth-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={!ready||busy}>
       {mode!=='setup'&&<label htmlFor="rpm-auth-email">{tr('Adres e-mail','Email address')}<div className="rpm-auth-input"><Mail size={18} aria-hidden="true"/><input id="rpm-auth-email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="np. kierowca@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></div></label>}
       {mode==='setup'&&<label htmlFor="rpm-auth-name">{tr('Imię (opcjonalnie)','First name (optional)')}<div className="rpm-auth-input"><UserRound size={18} aria-hidden="true"/><input id="rpm-auth-name" name="name" autoComplete="given-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></div></label>}
       {(mode==='login'||mode==='setup')&&<><label htmlFor="rpm-auth-password">{tr('Hasło','Password')}<div className="rpm-auth-input"><KeyRound size={18} aria-hidden="true"/><input id="rpm-auth-password" name="password" type={visible?'text':'password'} required autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='setup'?15:undefined} maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="rpm-auth-eye" aria-label={visible?tr('Ukryj hasło','Hide password'):tr('Pokaż hasło','Show password')} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
       {mode==='setup'&&<><label htmlFor="rpm-auth-confirm">{tr('Powtórz hasło','Confirm password')}<div className="rpm-auth-input"><LockKeyhole size={18} aria-hidden="true"/><input id="rpm-auth-confirm" name="confirm" required type={visible?'text':'password'} autoComplete="new-password" minLength={15} maxLength={256} value={confirm} onChange={e=>setConfirm(e.target.value)}/></div></label><p className="rpm-auth-hint">{tr('Minimum 15 znaków. Użyj unikalnej frazy lub menedżera haseł.','At least 15 characters. Use a unique passphrase or password manager.')}</p></>}</>}
       {mode==='login'&&<Link className="rpm-auth-forgot" href="/forgot-password">{tr('Nie pamiętasz hasła?','Forgot your password?')}</Link>}
       <button className="rpm-auth-submit" type="submit" disabled={!ready||busy}>{busy?tr('Przetwarzanie…','Processing…'):mode==='login'?tr('Zaloguj się','Sign in'):mode==='setup'?tr('Zapisz hasło','Save password'):tr('Wyślij link e-mail','Send email link')}<ArrowRight size={18} aria-hidden="true"/></button>
      </fieldset>
     </form>
     {error&&<div className="rpm-auth-alert rpm-auth-error" role="alert">{error}</div>}
     {message&&<div className="rpm-auth-alert rpm-auth-success" role="status"><CheckCircle2 size={20} aria-hidden="true"/><p>{message}</p></div>}
    </>}
    {mode!=='login'&&<Link className="rpm-auth-return" href="/login"><ArrowLeft size={16} aria-hidden="true"/>{tr('Wróć do logowania','Back to sign in')}</Link>}
    <div className="rpm-auth-bottom"><p>{tr('Zakupy bez rejestracji?','Shopping without an account?')} <Link href="/sklep">{tr('Przejdź do sklepu','Browse shop')}</Link></p><Link href="/informacje#dane-osobowe">{tr('Informacje o danych osobowych','Personal data information')}</Link></div>
   </section>
  </div>
 </main><StorefrontFooter lang={lang}/></>
}
