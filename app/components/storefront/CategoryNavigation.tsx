'use client';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import {useEffect,useLayoutEffect,useRef} from 'react';
import type {Dispatch,SetStateAction} from 'react';
import {ArrowRight,ChevronRight,Menu,Truck,X} from 'lucide-react';
import styles from './road-assistance-navigation.module.css';
import {FMIC_CATEGORY_TREE} from '../../fmic-categories';

export type CategoryNavigationProps={
 mobileMenu:boolean;
 setMobileMenu:Dispatch<SetStateAction<boolean>>;
 activeFmicRoot:number|null;
 setActiveFmicRoot:Dispatch<SetStateAction<number|null>>;
 activeFmicSub:number|null;
 setActiveFmicSub:Dispatch<SetStateAction<number|null>>;
 onOpenCatalogPath:(names:string[])=>void;
 onMotoLab:()=>void;
 productsOnly?:boolean;
};

const shortLabels:Record<string,string>={'Układ dolotowy':'Dolot','Układ chłodzenia':'Chłodzenie','Układ paliwowy':'Paliwo','Układ wydechowy':'Wydech','Wyposażenie wnętrza i kierowcy':'Wnętrze i kierowca'};

const categoryIcons:Record<string,string>={"Układ dolotowy":"intake","Układ chłodzenia":"cooling","Układ paliwowy":"fuel","Układ wydechowy":"exhaust","Hamulce i koła":"brakes","Napęd i zawieszenie":"drivetrain","Silnik i turbo":"turbo","Elektronika":"ecu","Wyposażenie wnętrza i kierowcy":"seat","Detailing":"detail","Pozostałe":"other"};
function CategoryIcon({name}:{name:string}){
 const url='url(/category-icons/'+(categoryIcons[name]??'other')+'.svg)';
 return <span className="rpm-nav-pictogram" aria-hidden="true" style={{maskImage:url,WebkitMaskImage:url}}/>;
}

/** Desktop three-level hover menu and mobile category drawer. */
export default function CategoryNavigation({
 mobileMenu,setMobileMenu,activeFmicRoot,setActiveFmicRoot,activeFmicSub,
 setActiveFmicSub,onOpenCatalogPath,onMotoLab,productsOnly=false
}:CategoryNavigationProps){
 const {t}=useStorefrontLanguage();
 const navRef=useRef<HTMLElement>(null);
 const drawerToggle=useRef<HTMLButtonElement>(null);
 const drawer=useRef<HTMLElement>(null);
 const drawerClose=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!mobileMenu)return;
  let cancelled=false;
  const frame=requestAnimationFrame(async()=>{
   await Promise.allSettled(drawer.current?.getAnimations().map(animation=>animation.finished)??[]);
   if(!cancelled&&!drawer.current?.contains(document.activeElement))drawerClose.current?.focus({preventScroll:true});
  });
  return()=>{cancelled=true;cancelAnimationFrame(frame)};
 },[mobileMenu]);
 function closeDrawer(){
  setMobileMenu(false);
  drawerToggle.current?.focus({preventScroll:true});
 }
 function positionPanel(i:number){
  const root=navRef.current?.querySelectorAll<HTMLElement>('.rpm-desktop-root')[i];
  if(!root)return;
  const bounds=root.getBoundingClientRect();
  const viewport=document.documentElement.clientWidth;
  const right=viewport-bounds.left, left=bounds.right;
  const reverse=right<580&&left>right;
  root.dataset.cascadeSide=reverse?'left':'right';
  root.style.setProperty('--rpm-cascade-width',Math.max(0,Math.min(580,(reverse?left:right)-4))+'px');
  root.style.setProperty('--rpm-cascade-height',Math.max(96,window.innerHeight-bounds.bottom-12)+'px');
 }
 useEffect(()=>{
  if(activeFmicRoot===null||mobileMenu)return;
  const nav=navRef.current;
  if(!nav)return;
  const update=()=>positionPanel(activeFmicRoot);
  update();
  const observer=new ResizeObserver(update);
  observer.observe(nav);
  nav.querySelectorAll('.rpm-desktop-root-button').forEach(el=>observer.observe(el));
  window.addEventListener('resize',update);
  return()=>{observer.disconnect();window.removeEventListener('resize',update)};
 },[activeFmicRoot,mobileMenu]);
 useLayoutEffect(()=>{
  if(activeFmicRoot===null||activeFmicSub===null||mobileMenu)return;
  const panel=navRef.current?.querySelector<HTMLElement>('#rpm-cascade-'+activeFmicRoot);
  const groups=panel?.querySelector<HTMLElement>('.rpm-cascade-groups');
  const row=groups?.querySelector<HTMLElement>('.rpm-cascade-group.is-selected');
  const leaves=panel?.querySelector<HTMLElement>('.rpm-cascade-leaves');
  if(!panel||!groups||!row||!leaves)return;
  const update=()=>{
   const panelTop=panel.getBoundingClientRect().top;
   const list=groups.getBoundingClientRect();
   const item=row.getBoundingClientRect();
   const visible=item.bottom>list.top&&item.top<list.bottom;
   const rowTop=Math.max(list.top,item.top)-panelTop;
   const maxTop=Math.max(0,window.innerHeight-12-panelTop-leaves.offsetHeight);
   leaves.style.marginTop=Math.max(0,Math.min(rowTop,maxTop))+'px';
   leaves.style.visibility=visible?'visible':'hidden';
  };
  update();
  groups.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  const observer=new ResizeObserver(update);
  observer.observe(groups);observer.observe(leaves);
  return()=>{groups.removeEventListener('scroll',update);window.removeEventListener('resize',update);observer.disconnect()};
 },[activeFmicRoot,activeFmicSub,mobileMenu]);
 const closeDesktop=()=>{setActiveFmicRoot(null);setActiveFmicSub(null)};
 const openDesktop=(i:number)=>{positionPanel(i);setActiveFmicRoot(i);setActiveFmicSub(null)};
 const navigate=(names:string[])=>{closeDesktop();onOpenCatalogPath(names)};
 return (
  <>
 <nav ref={navRef} className="rpm-desktop-categories rpm-classic-navigation" aria-label={t("Kategorie produktów")}>
 {FMIC_CATEGORY_TREE.map((root,i)=>{
 const isOpen=activeFmicRoot===i&&!mobileMenu;
 const selected=activeFmicSub===null?undefined:root.children[activeFmicSub];
 return <div key={root.name} className={'rpm-desktop-root'+(isOpen?' active':'')}
 onMouseEnter={()=>{if(!isOpen)openDesktop(i)}}
 onMouseLeave={e=>{if(!e.currentTarget.querySelector('.rpm-cascade-panel')?.contains(document.activeElement))closeDesktop()}}
 onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))closeDesktop()}}
 onKeyDown={e=>{if(e.key==='Escape'&&isOpen){e.preventDefault();e.currentTarget.querySelector<HTMLButtonElement>('.rpm-desktop-root-button')?.focus();closeDesktop()}}}>
 <button type="button" className="rpm-desktop-root-button" title={t(root.name)}
 aria-expanded={isOpen} aria-controls={isOpen?'rpm-cascade-'+i:undefined}
 onFocus={()=>{if(!isOpen)openDesktop(i)}} onClick={()=>navigate([root.name])}
 onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();if(!isOpen)openDesktop(i);requestAnimationFrame(()=>navRef.current?.querySelector<HTMLButtonElement>('#rpm-cascade-'+i+' .rpm-cascade-group')?.focus())}}}>
 <span className="rpm-nav-category-label">{t(productsOnly?(shortLabels[root.name]??root.name):root.name)}</span>
 </button>
 {isOpen&&<div className="rpm-cascade-panel" id={'rpm-cascade-'+i}>
 <div className="rpm-cascade-groups" aria-label={t("Podkategorie")}>
 {root.children.map((sub,j)=><button key={sub.name} type="button" className={'rpm-cascade-group'+(activeFmicSub===j?' is-selected':'')}
 aria-expanded={sub.children.length?activeFmicSub===j:undefined}
 onMouseEnter={()=>setActiveFmicSub(j)} onFocus={()=>setActiveFmicSub(j)}
 onKeyDown={e=>{if(e.key==='ArrowRight'&&sub.children.length){e.preventDefault();e.currentTarget.closest('.rpm-cascade-panel')?.querySelector<HTMLButtonElement>('.rpm-cascade-leaves button')?.focus()}}}
 onClick={()=>navigate([root.name,sub.name])}><span>{t(sub.name)}</span>{sub.children.length>0&&<ChevronRight size={15} aria-hidden="true"/>}</button>)}
 </div>
 {selected&&selected.children.length>0&&<div className="rpm-cascade-leaves" key={selected.name} aria-label={t(selected.name)}
 onKeyDown={e=>{if(e.key==='ArrowLeft'){e.preventDefault();e.currentTarget.closest('.rpm-cascade-panel')?.querySelector<HTMLButtonElement>('.rpm-cascade-group.is-selected')?.focus()}}}>
 {selected.children.map(leaf=><button type="button" key={leaf.name} onClick={()=>navigate([root.name,selected.name,leaf.name])}>{t(leaf.name)}</button>)}
 </div>}
 </div>}</div>
 })}
 {!productsOnly&&<><button type="button" className="rpm-desktop-motolab" onClick={onMotoLab}>MOTOLAB <ArrowRight size={14}/></button>
 <a className={styles.desktopRoad} href="/autopomoc"><Truck size={15}/> AUTO POMOC</a></>}
 </nav>
 <nav className="rpm-clean-nav" aria-label={t("Nawigacja sklepu")}>
 <button ref={drawerToggle} type="button" className="rpm-clean-categories-button" aria-label={t("Kategorie produktów")} aria-expanded={mobileMenu} aria-controls="rpm-category-drawer" onClick={()=>{setMobileMenu(v=>!v);setActiveFmicRoot(null);setActiveFmicSub(null)}}>{mobileMenu?<X size={19}/>:<Menu size={19}/>} <span>{t("KATEGORIE PRODUKTÓW")}</span> <ChevronRight size={15}/></button>
 {!productsOnly&&<button type="button" className="rpm-clean-motolab" onClick={onMotoLab}>MOTOLAB <ArrowRight size={16}/></button>}
 </nav>
 {mobileMenu&&<div className="rpm-drawer-backdrop" onClick={closeDrawer} aria-hidden="true"/>}
 <aside ref={drawer} id="rpm-category-drawer" className={'rpm-category-drawer'+(mobileMenu?' is-open':'')} role="dialog" aria-modal={mobileMenu?true:undefined} aria-label={t("Kategorie produktów")} aria-hidden={!mobileMenu} inert={!mobileMenu} onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDrawer();return}
  if(e.key!=='Tab')return;
  const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')).filter(el=>el.getClientRects().length>0);
  const first=items[0],last=items[items.length-1];
  if(!first||!last){e.preventDefault();return}
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }}>>
 <div className="rpm-drawer-head"><div className="rpm-drawer-heading"><span className="rpm-drawer-eyebrow">{t("RPM CUSTOM / SKLEP")}</span><strong>{t("Kategorie produktów")}</strong></div><button ref={drawerClose} type="button" onClick={closeDrawer} aria-label={t("Zamknij kategorie")}><X size={22}/></button></div><div className="rpm-drawer-hint">{t("Wybierz dział lub rozwiń strzałką podkategorie")}</div>
 {!productsOnly&&<a className={styles.drawerRoad} href="/autopomoc"><Truck size={18}/> POMOC DROGOWA — WEZWIJ LAWETĘ <ArrowRight size={15}/></a>}
 <div className="rpm-drawer-scroll">
 {FMIC_CATEGORY_TREE.map((root,i)=><div key={root.name} className={"rpm-drawer-root"+(activeFmicRoot===i?" is-active":"")}>
 <div className="rpm-drawer-root-line"><button type="button" onClick={()=>onOpenCatalogPath([root.name])}><CategoryIcon name={root.name}/><span>{t(root.name)}</span></button><button type="button" className="rpm-drawer-expand" aria-label={t('Rozwiń ')+t(root.name)} aria-expanded={activeFmicRoot===i} onClick={()=>{setActiveFmicRoot(activeFmicRoot===i?null:i);setActiveFmicSub(null)}}><ChevronRight size={18}/></button></div>
 {activeFmicRoot===i&&<div className="rpm-drawer-subs">{root.children.map((sub,j)=><div key={j} className={"rpm-drawer-sub"+(activeFmicSub===j?" is-active":"")}><div className="rpm-drawer-sub-line"><button type="button" onClick={()=>onOpenCatalogPath([root.name,sub.name])}>{t(sub.name)}</button>{sub.children.length>0&&<button type="button" className="rpm-drawer-expand" aria-label={t('Rozwiń ')+t(sub.name)} aria-expanded={activeFmicSub===j} onClick={()=>setActiveFmicSub(activeFmicSub===j?null:j)}><ChevronRight size={16}/></button>}</div>{activeFmicSub===j&&sub.children.length>0&&<div className="rpm-drawer-leaves">{sub.children.map((leaf,k)=><button type="button" key={k} onClick={()=>onOpenCatalogPath([root.name,sub.name,leaf.name])}>{t(leaf.name)}</button>)}</div>}</div>)}</div>}
 </div>)}
 </div></aside>
  </>
 );
}
