'use client';
import '../styles/admin-local.css';
import '../styles/admin-workspace.css';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {hasUnsavedChanges} from './settings/power-guides/useUnsavedChanges';
import {LayoutDashboard,Package,ShoppingBag,Menu,X,ExternalLink,Settings,LogOut,Wrench,Truck} from 'lucide-react';
import {ADMIN_GROUPS,activeAdminLink,activeAdminGroup,adminPageLabel,workspaceTabs,detailTabs} from '../lib/admin-navigation';
const icons={dashboard:LayoutDashboard,orders:ShoppingBag,package:Package,truck:Truck,wrench:Wrench,settings:Settings};
export default function AdminLayout({children}:{children:React.ReactNode}){
 const path=usePathname(),active=activeAdminLink(path),group=activeAdminGroup(path),pageLabel=adminPageLabel(path),tabs=workspaceTabs(group),details=detailTabs(path);
 const [open,setOpen]=useState(false),[compact,setCompact]=useState(false),[loggingOut,setLoggingOut]=useState(false),[logoutError,setLogoutError]=useState('');
 async function logout(){if(loggingOut||hasUnsavedChanges()&&!window.confirm('Wylogować mimo niezapisanych zmian?'))return;setLoggingOut(true);setLogoutError('');try{const r=await fetch('/api/admin/logout',{method:'POST',cache:'no-store'});if(!r.ok&&r.status!==401)throw Error();try{sessionStorage.removeItem('rpm-office-quick-draft-v1')}catch{}window.location.assign('/admin/login')}catch{setLogoutError('Nie udało się zakończyć sesji. Spróbuj ponownie.');setLoggingOut(false)}}
 const drawer=useRef<HTMLElement>(null),trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const modal=compact&&open;
 useEffect(()=>{const media=window.matchMedia('(max-width:750px)');const sync=()=>{setCompact(media.matches);if(!media.matches)setOpen(false)};sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[]);
 useEffect(()=>{setOpen(false)},[path]);
 function closeMenu(){setOpen(false);requestAnimationFrame(()=>{if(trigger.current?.getClientRects().length)trigger.current.focus()})}
 useEffect(()=>{const guard=(e:MouseEvent)=>{if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!hasUnsavedChanges())return;const target=e.target instanceof Element?e.target.closest('a[href]'):null;if(!(target instanceof HTMLAnchorElement)||target.target&&target.target!=='_self'||target.hasAttribute('download'))return;const next=new URL(target.href,window.location.href);if(next.origin!==window.location.origin||next.pathname===window.location.pathname&&next.search===window.location.search)return;if(!window.confirm('Masz niezapisane zmiany lub trwającą operację. Opuścić ekran?')){e.preventDefault();e.stopPropagation()}};document.addEventListener('click',guard,true);return()=>document.removeEventListener('click',guard,true)},[]);
 useEffect(()=>{
  if(!modal)return;
  closeButton.current?.focus();
  const focusable=()=>Array.from(drawer.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),[tabindex]:not([tabindex="-1"])')??[]).filter(e=>e.getClientRects().length>0);
  const close=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();setOpen(false);requestAnimationFrame(()=>trigger.current?.focus());return}
   if(e.key!=='Tab')return;
   const items=focusable(),first=items[0],last=items.at(-1),active=document.activeElement;
   if(!first||!last){e.preventDefault();return}
   if(!drawer.current?.contains(active)||e.shiftKey&&active===first||!e.shiftKey&&active===last){e.preventDefault();(e.shiftKey?last:first).focus()}
  };
  document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)
 },[modal]);
 if(path==='/admin/login')return <>{children}</>;
 return <div className={'rpm-admin-shell'+(path==='/admin/office'?' rpm-admin-office-shell':'')}>
 <aside ref={drawer} id="rpm-admin-navigation" role={modal?"dialog":undefined} aria-modal={modal?true:undefined} aria-label="Nawigacja administratora" inert={compact&&!open} className={'rpm-admin-nav '+(open?'is-open':'')}>
 <div className="rpm-admin-brand"><img className="rpm-admin-original-logo" src="/rpm-logo.png.png" alt="RPM Custom"/><small>PANEL ADMINISTRATORA</small><button ref={closeButton} className="rpm-admin-close" type="button" onClick={closeMenu} aria-label="Zamknij menu"><X size={20}/></button></div>
 <nav className="rpm-admin-workspaces-nav" aria-label="Główne moduły">{ADMIN_GROUPS.map(g=>{const Icon=icons[g.icon],selected=group?.id===g.id;return <Link key={g.id} href={g.href} onClick={()=>{if(modal)closeMenu()}} aria-current={selected?'true':undefined} className={'rpm-admin-nav-item '+(selected?'active':'')}><Icon size={20}/><span>{g.label}</span></Link>})}</nav>
 <div className="rpm-admin-nav-bottom"><Link href="/" target="_blank" rel="noopener noreferrer" className="rpm-admin-nav-item"><ExternalLink size={18}/> Zobacz sklep</Link><button type="button" className="rpm-admin-nav-item rpm-admin-logout" disabled={loggingOut} onClick={()=>void logout()}><LogOut size={18}/> {loggingOut?'Wylogowywanie…':'Wyloguj'}</button>{logoutError&&<p role="alert" className="rpm-settings-error">{logoutError}</p>}<small>RPM Custom · Back Office</small></div>
 </aside>{modal&&<button type="button" className="rpm-admin-backdrop" tabIndex={-1} aria-hidden="true" onClick={closeMenu}/> }
 <div className="rpm-admin-main" inert={modal}><div className="rpm-admin-mobile-bar"><button ref={trigger} type="button" onClick={()=>setOpen(true)} aria-label="Otwórz menu" aria-expanded={open} aria-controls="rpm-admin-navigation"><Menu size={23}/></button><strong>{group?.label??pageLabel}</strong></div><div className="rpm-admin-desktop-bar"><span>Back Office / <strong>{group?.label??pageLabel}</strong>{group&&group.label!==pageLabel?' / '+pageLabel:''}</span></div>
 {tabs.length>0&&<nav className="rpm-admin-workspace-tabs" aria-label="Sekcje modułu">{tabs.map(t=>{const selected=(active?.tab??active?.href)===t.href;return <Link key={t.href} href={t.href} aria-current={selected?'page':undefined} className={selected?'active':''}>{t.label}</Link>})}</nav>}
 {details.length>0&&<nav className="rpm-admin-detail-tabs" aria-label="Podsekcje modułu">{details.map(t=><Link key={t.href} href={t.href} aria-current={active?.href===t.href?'page':undefined} className={active?.href===t.href?'active':''}>{t.label}</Link>)}</nav>}
 <div className="rpm-admin-workspace" key={path} tabIndex={-1}>{children}</div></div>
 </div>;
}
