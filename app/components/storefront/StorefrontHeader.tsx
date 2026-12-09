'use client';
import {en} from '../../lib/translations';
import {useEffect,useRef,useState} from 'react';
import {matchesSearch} from '../../lib/header-search';
import {productPath} from '../../lib/product-path';
import './header-search.css';
import HeaderLogo from './LogoLaser';
import {categoryPath} from '../../category-routing';
import {searchCategoryHref} from '../../lib/search-category-tree';
import {Package,Search,ShoppingCart,UserRound,Warehouse} from 'lucide-react';
import type {CategoryNavigationProps} from './CategoryNavigation';
import CategoryNavigation from './CategoryNavigation';
import MotoLabMenu from './MotoLabMenu';
import CustomerNotificationBell from './CustomerNotificationBell';

type Suggestion={sku:string;name:string;proposed_gross:string;available:boolean;image:string|null;manual_stock_status?:string};
type OwnSuggestion={id:string;name:string;sku:string;price:number;image?:string;keywords?:string};
type Props=CategoryNavigationProps&{
 fmicPreview?:boolean;
 previewOnly?:boolean;
 ownSuggestions?:OwnSuggestion[];
 onOwnSuggestion?:(id:string)=>void;
 compactCategories:boolean|null;
 lang:'pl'|'en';
 query:string;
 count:number;
 onQuery:(value:string)=>void;
 onHome:()=>void;
 onSearchSubmit:()=>void;
 onClearSearch?:()=>void;
 onLanguageChange:(value:'pl'|'en')=>void;
 onGarage:()=>void;
 onCart:()=>void;
};

/** Storefront header keeps the existing DOM and CSS class names. */
export default function StorefrontHeader({
 compactCategories,lang,query,count,onQuery,onHome,onSearchSubmit,onClearSearch,fmicPreview=false,previewOnly=false,ownSuggestions=[],onOwnSuggestion,
 onLanguageChange,onGarage,onCart,mobileMenu,setMobileMenu,
 activeFmicRoot,setActiveFmicRoot,activeFmicSub,setActiveFmicSub,
 onOpenCatalogPath,onMotoLab
}:Props){
 const t=(label:string)=>lang==='en'?(en[label]??label):label;
 const [open,setOpen]=useState(false),[remote,setRemote]=useState<Suggestion[]>([]),[pending,setPending]=useState(false),[failed,setFailed]=useState(false),[active,setActive]=useState(-1);
 const [categories,setCategories]=useState<{name:string;count:number}[]>([]),[remoteTotal,setRemoteTotal]=useState<number|null>(null);
 const form=useRef<HTMLFormElement>(null),input=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null);
 const term=query.trim();
 const own=remoteTotal===null&&term.length>=2?ownSuggestions.filter(p=>matchesSearch(term,[p.name,p.sku,p.keywords])).slice(0,3):[];
 const results=[...own.map(p=>({key:'own-'+p.id,name:p.name,sku:p.sku,price:p.price,image:p.image??null,available:null as boolean|null,stockStatus:undefined as string|undefined,choose:()=>window.location.assign(productPath(p.name,p.sku))})),...remote.filter(p=>!own.some(o=>o.sku===p.sku)).map(p=>({key:'fmic-'+p.sku,name:p.name,sku:p.sku,price:Number(p.proposed_gross),image:p.image,available:p.available as boolean|null,stockStatus:p.manual_stock_status,choose:()=>{window.location.assign(productPath(p.name,p.sku))}}))];
 useEffect(()=>{setRemote([]);setCategories([]);setRemoteTotal(null);setActive(-1);setFailed(false);setPending(false);if(!open||!fmicPreview||term.length<2)return;const controller=new AbortController();setPending(true);const timer=setTimeout(async()=>{try{const response=await fetch('/api/catalog/fmic/suggest?'+new URLSearchParams({q:term}),{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error('Search unavailable');const data=await response.json();if(!controller.signal.aborted){setRemote(data.items??[]);setCategories(data.categories??[]);setRemoteTotal(data.total??null)}}catch{if(!controller.signal.aborted)setFailed(true)}finally{if(!controller.signal.aborted)setPending(false)}},200);return()=>{clearTimeout(timer);controller.abort()}},[term,open,fmicPreview]);
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(!form.current?.contains(e.target as Node))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[]);
 useEffect(()=>{if(!term){setOpen(false);setActive(-1)}},[term]);
 const visible=open&&term.length>=2;
 const options=[...categories.map(c=>({key:'category-'+c.name,choose:()=>window.location.assign(searchCategoryHref(categoryPath([c.name]),term))})),...results];
 const activeOption=visible&&active>=0?options[active]:undefined;
 useEffect(()=>{if(!activeOption)return;const box=list.current,option=box?.querySelector<HTMLElement>('#rpm-search-option-'+active);if(!box||!option)return;const b=box.getBoundingClientRect(),r=option.getBoundingClientRect();if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom;else if(r.top<b.top)box.scrollTop-=b.top-r.top},[active,activeOption?.key]);
 function choose(i:number){const result=options[i];if(!result)return;setOpen(false);setActive(-1);result.choose()}
 return (
<header inert={previewOnly} className={"header rpm-header-v2"+(compactCategories===true?" rpm-header-compact":" rpm-header-wide")+(compactCategories===null?" rpm-header-measuring":"")+" rpm-header-product-first"}>
 <div className="rpm-header-main">
 <HeaderLogo onHome={onHome}/>
 <form ref={form} className="rpm-header-search rpm-live-search" role="search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}} onSubmit={e=>{e.preventDefault();if(activeOption){choose(active);return}setOpen(false);setActive(-1);onSearchSubmit()}}>
 <label htmlFor="rpm-header-query" className="rpm-visually-hidden">{lang==='en'?'Search products':'Szukaj produktów'}</label>
 <input ref={input} id="rpm-header-query" value={query} maxLength={120} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={visible?"rpm-search-results":undefined} aria-activedescendant={activeOption?'rpm-search-option-'+active:undefined} onFocus={()=>setOpen(true)} onChange={e=>{setRemote([]);setCategories([]);setRemoteTotal(null);setActive(-1);onQuery(e.target.value);setOpen(true)}} onKeyDown={e=>{if(e.key==='Escape'&&visible){e.preventDefault();e.stopPropagation();setOpen(false);setActive(-1)}else if(e.key==='ArrowDown'&&term.length>=2){e.preventDefault();setOpen(true);setActive(i=>Math.min(options.length-1,i+1))}else if(e.key==='ArrowUp'&&visible){e.preventDefault();setActive(i=>i<0?options.length-1:Math.max(-1,i-1))}}} placeholder={lang==='en'?'Name or part number':'Nazwa lub numer części'}/>
 <button type="button" hidden={!query} style={{display:query?'':'none',flexShrink:0,width:32,background:'transparent',color:'inherit'}} aria-label={lang==='en'?'Clear search':'Wyczyść wyszukiwanie'} onClick={()=>{setOpen(false);setActive(-1);if(onClearSearch)onClearSearch();else onQuery('');input.current?.focus()}}>×</button>
 <button type="submit" aria-label={lang==='en'?'Search':'Szukaj'}><Search size={21}/></button>
 {visible&&<div className="rpm-search-dropdown"><div ref={list} id="rpm-search-results" role="listbox" aria-label={lang==='en'?'Search suggestions':'Podpowiedzi wyszukiwania'} aria-busy={pending}>{categories.length>0&&<><div className="rpm-search-caption" role="presentation" aria-hidden="true">{lang==='en'?'Matching categories':'Pasujące kategorie'}</div>{categories.map((c,i)=><div role="option" aria-selected={active===i} id={'rpm-search-option-'+i} className={'rpm-search-category '+(active===i?'active':'')} key={c.name} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}><span>{t(c.name)}</span><small>{c.count}</small><span aria-hidden="true">›</span></div>)}</>}<div className="rpm-search-caption" role="presentation" aria-hidden="true">{lang==='en'?'Product suggestions':'Podpowiedzi produktów'}</div>{results.map((p,i)=><div role="option" aria-selected={active===categories.length+i} id={'rpm-search-option-'+(categories.length+i)} key={p.key} className={'rpm-search-result '+(active===categories.length+i?'active':'')} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(categories.length+i)}><span className="rpm-search-thumb">{p.image?<img src={p.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display='none'}}/>:<Package size={22}/>}</span><span className="rpm-search-info"><strong>{p.name}</strong><small>{p.sku}</small>{p.available!==null&&<small className={p.available?'in-stock':'out-stock'}>{p.stockStatus==='order'?t("Na zamówienie"):p.available?t("Dostępny"):t("Niedostępny")}</small>}</span><strong className="rpm-search-price">{p.price.toLocaleString('pl-PL',{style:'currency',currency:'PLN'})}</strong></div>)}</div>{pending&&<p role="status">{t("Szukam…")}</p>}{failed&&<p role="status">{t("Nie udało się pobrać podpowiedzi FMIC. Spróbuj wyszukać ponownie.")}</p>}{!pending&&!failed&&!results.length&&<p role="status">{t("Brak pasujących produktów")}</p>}<button type="button" className="rpm-search-all" onMouseDown={e=>e.preventDefault()} onClick={()=>{setOpen(false);setActive(-1);onSearchSubmit()}}>{lang==='en'?'View all results':'Zobacz wszystkie wyniki'}{remoteTotal!==null?' ('+remoteTotal.toLocaleString('pl-PL') + ')':''}</button></div>}
 </form>
 <div className="header-actions rpm-header-actions"><MotoLabMenu lang={lang}/><div className="language-switch" role="group" aria-label="Language / Język"><button type="button" className={lang==='pl'?'active':''} aria-label="Polski" aria-pressed={lang==='pl'} onClick={()=>onLanguageChange('pl')}>🇵🇱<span>PL</span></button><button type="button" className={lang==='en'?'active':''} aria-label="English" aria-pressed={lang==='en'} onClick={()=>onLanguageChange('en')}>🇬🇧<span>EN</span></button></div><a className="rpm-header-account" href="/account" title={t("Moje konto")}><UserRound size={20}/><span>{lang==='en'?'Account':t("Moje konto")}</span></a>{!previewOnly&&<CustomerNotificationBell lang={lang}/>}<button className="rpm-header-garage" title={t("Twój garaż")} onClick={onGarage}><Warehouse size={20}/><span>{t("Twój garaż")}</span></button><button className="cart-btn" aria-label={t("Koszyk")+(count>0?' ('+count+')':'')} title={t("Koszyk")} onClick={onCart}><ShoppingCart size={22}/><span>{lang==='en'?'Cart':'Koszyk'}</span>{count>0&&<i>{count}</i>}</button></div>
 </div>
 <CategoryNavigation
 mobileMenu={mobileMenu} setMobileMenu={setMobileMenu}
 activeFmicRoot={activeFmicRoot} setActiveFmicRoot={setActiveFmicRoot}
 activeFmicSub={activeFmicSub} setActiveFmicSub={setActiveFmicSub}
 onOpenCatalogPath={onOpenCatalogPath} onMotoLab={onMotoLab} productsOnly={true}
 />
 </header>
 );
}
