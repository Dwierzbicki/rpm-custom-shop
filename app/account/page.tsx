'use client';
import '../styles/customer-account.css';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import RpmLoader from '../components/shared/RpmLoader';
function AccountContent(){
 const [user,setUser]=useState<{email:string|null;display_name:string|null}|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 async function logout(all=false){setError('');try{const r=await fetch('/api/auth/logout'+(all?'?all=1':''),{method:'POST'});if(!r.ok)throw Error();location.assign('/login')}catch{setError('Nie udało się zakończyć sesji. Spróbuj ponownie.')}}
 useEffect(()=>{fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json()).then(data=>setUser(data.user||null)).catch(()=>{}).finally(()=>setLoading(false))},[]);
 if(loading)return <main className="rpm-login-page"><RpmLoader title="Ładowanie konta"/></main>;
 if(!user)return <main className="rpm-login-page"><div className="rpm-login-card"><h1>Twoje konto</h1><p>Zaloguj się, aby zobaczyć swój profil.</p><Link href="/login">Przejdź do logowania</Link><Link href="/register">Załóż konto My RPM</Link><Link href="/forgot-password">Nie pamiętasz hasła?</Link></div></main>;
 return <main className="rpm-login-page"><section className="rpm-login-card"><span className="eyebrow">RPM CUSTOM / KONTO</span><h1>Cześć, {user.display_name||'Kierowco'}!</h1><p>{user.email}</p><p>Twoje konto jest aktywne. Historia zamówień pojawi się po podłączeniu zamówień do konta.</p><Link href="/">Wróć do sklepu</Link><button className="outline" onClick={()=>void logout()}>Wyloguj się</button><button className="outline" onClick={()=>void logout(true)}>Wyloguj wszystkie urządzenia</button>{error&&<p role="alert">{error}</p>}</section></main>;
}

export default function Account(){return <><StandaloneStorefrontHeader/><AccountContent/><StorefrontFooter/></>}
