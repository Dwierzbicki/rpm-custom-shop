'use client';
import '../styles/customer-account.css';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import RpmLoader from '../components/shared/RpmLoader';
import Link from 'next/link';
import {useEffect,useState} from 'react';
export default function Login(){
 const [mode,setMode]=useState<'login'|'register'|'reset'|'setup'>('login'),[token,setToken]=useState(''),[email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[visible,setVisible]=useState(false),[enabled,setEnabled]=useState<boolean|null>(null),[mailReady,setMailReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{const hash=new URLSearchParams(location.hash.slice(1)).get('setup');if(hash){setToken(hash);setMode('setup');history.replaceState(null,'',location.pathname)}fetch('/api/auth/native',{cache:'no-store'}).then(r=>r.json()).then(d=>{setEnabled(d.enabled===true);setMailReady(d.mailReady===true)}).catch(()=>setEnabled(false))},[]);
 const change=(value:typeof mode)=>{setMode(value);setError('');setMessage('');setPassword('');setConfirm('');setVisible(false)};
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||!enabled||((mode==='register'||mode==='reset')&&!mailReady))return;setBusy(true);setError('');setMessage('');
 try{const action=mode==='login'?'login':mode==='setup'?'setup':'link';
 const r=await fetch('/api/auth/native',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='login'?{action,email,password}:action==='setup'?{action,token,name,password,confirm}:{action,email,purpose:mode})});const d=await r.json();if(!r.ok)throw Error(d.error??'Nie udało się wykonać operacji.');
 if(action==='login'){location.assign('/account');return}
 if(action==='setup'){change('login');setToken('');setMessage('Hasło zostało ustawione. Zaloguj się.')}
 else setMessage('Sprawdź skrzynkę pocztową i folder spam. Link do ustawienia hasła jest ważny 30 minut.');
 }catch(e){setError(e instanceof Error?e.message:'Błąd połączenia.')}finally{setBusy(false)}
 }
 return <><StandaloneStorefrontHeader/><main className="rpm-login-page">{enabled===null?<RpmLoader title="Przygotowujemy logowanie"/>:<section className="rpm-login-card rpm-native-login"><img className="rpm-auth-logo" src="/optimized/logo.webp" alt="RPM Custom"/><span className="eyebrow">MY RPM / TWOJE KONTO</span><div className="rpm-auth-tabs"><button type="button" className={mode==='login'?'primary':'outline'} onClick={()=>change('login')}>Zaloguj się</button><button type="button" className={mode==='register'?'primary':'outline'} onClick={()=>change('register')}>Załóż konto</button></div><h1>{mode==='login'?'Witaj ponownie':mode==='register'?'Dołącz do RPM Custom':mode==='reset'?'Odzyskaj dostęp':'Ustaw nowe hasło'}</h1><p>{mode==='login'?'Zaloguj się do swojego konta RPM Custom.':mode==='setup'?'Wybierz bezpieczne hasło. Ustawienie hasła zakończy wszystkie poprzednie sesje.':'Potwierdź adres e-mail za pomocą jednorazowego linku, a następnie ustaw hasło.'}</p>
 {!enabled?<p role="status">Rejestracja i logowanie zostaną udostępnione po zakończeniu konfiguracji poczty. Nadal możesz kupować bez konta.</p>:(mode==='register'||mode==='reset')&&!mailReady?<p role="status">Poczta aktywacyjna jest chwilowo niedostępna. Istniejące konta nadal mogą się logować.</p>:<form className="rpm-auth-form" onSubmit={submit}>
 {mode!=='setup'&&<label>Adres e-mail<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {mode==='setup'&&<label>Imię (opcjonalnie)<input autoComplete="given-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>}
 {(mode==='login'||mode==='setup')&&<><label>Hasło<input required type={visible?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='setup'?15:undefined} maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/></label>{mode==='setup'&&<><label>Powtórz hasło<input required type={visible?'text':'password'} autoComplete="new-password" minLength={15} maxLength={256} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><p className="rpm-login-note">Minimum 15 znaków. Możesz użyć długiej frazy i menedżera haseł.</p></>}<button type="button" className="outline" aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?'Ukryj hasło':'Pokaż hasło'}</button></>}
 <button type="submit" className="primary" disabled={busy}>{busy?'Przetwarzanie…':mode==='login'?'Zaloguj się':mode==='setup'?'Zapisz hasło':'Wyślij link e-mail'}</button>
 </form>}
 {error&&<p role="alert" className="rpm-settings-error">{error}</p>}{message&&<p role="status">{message}</p>}
 {mode==='login'&&<button type="button" className="rpm-auth-link" onClick={()=>change('reset')}>Nie pamiętasz hasła?</button>}<Link href="/informacje#dane-osobowe">Informacje o danych osobowych</Link><Link href="/">Wróć do sklepu – zakupy bez konta</Link></section>}</main><StorefrontFooter/></>
}
