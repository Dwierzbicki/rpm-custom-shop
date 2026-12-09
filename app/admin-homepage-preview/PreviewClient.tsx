'use client';
import {useEffect,useState,type MouseEvent} from 'react';
import HomeSections from '../components/storefront/HomeSections';
import StorefrontHeader from '../components/storefront/StorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import {PreviewLanguageContext} from '../components/storefront/hooks/useStorefrontLanguage';
import {useStorefrontMenu} from '../components/storefront/hooks/useStorefrontMenu';
import {HOMEPAGE_PREVIEW_READY,parsePreviewMessage,trustedPreviewEvent,type HomepagePreviewMessage} from '../lib/homepage-preview';
import {en} from '../lib/translations';
import type {Product} from '../data';
import type {CatalogState} from '../lib/cart-readiness';
import type {FeaturedItem} from '../lib/homepage-featured-db';
const noop=()=>{};
export default function PreviewClient(){
 const [draft,setDraft]=useState<HomepagePreviewMessage|null>(null);
 const [products,setProducts]=useState<Product[]>([]),[catalogState,setCatalogState]=useState<CatalogState>('loading'),[featured,setFeatured]=useState<FeaturedItem[]|null>(null),[featuredError,setFeaturedError]=useState(false);
 const menu=useStorefrontMenu('home');
 useEffect(()=>{
  if(window.parent===window)return;
  const receive=(event:MessageEvent)=>{if(!trustedPreviewEvent(event,window.location.origin,window.parent))return;const parsed=parsePreviewMessage(event.data);if(parsed)setDraft(parsed)};
  window.addEventListener('message',receive);
  window.parent.postMessage(HOMEPAGE_PREVIEW_READY,window.location.origin);
  return()=>window.removeEventListener('message',receive);
 },[]);
 const loaded=!!draft;
 useEffect(()=>{if(!loaded)return;const c=new AbortController();fetch('/api/catalog',{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.products))throw Error();if(!c.signal.aborted){setProducts(data.products);setCatalogState('ready')}}).catch(()=>{if(!c.signal.aborted)setCatalogState('error')});return()=>c.abort()},[loaded]);
 const showFeatured=!!draft?.homepage.sections.some(s=>s.id==='featured'&&s.enabled);
 const key=draft?JSON.stringify(draft.homepage.featured):'';
 useEffect(()=>{
  if(!showFeatured||!key)return;
  const selected=JSON.parse(key) as HomepagePreviewMessage['homepage']['featured'];
  const params=new URLSearchParams({mode:selected.mode});if(selected.mode==='manual')selected.skus.forEach(s=>params.append('sku',s));
  const c=new AbortController();setFeatured(null);setFeaturedError(false);
  fetch('/api/admin/settings/homepage/preview-products?'+params,{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.items))throw Error();if(!c.signal.aborted)setFeatured(data.items)}).catch(()=>{if(!c.signal.aborted){setFeatured([]);setFeaturedError(true)}});return()=>c.abort();
 },[showFeatured,key]);
 useEffect(()=>{if(draft)document.documentElement.lang=draft.lang},[draft?.lang]);
 // The menu hook measures on resize; trigger once when the real header mounts.
 useEffect(()=>{if(loaded)window.dispatchEvent(new Event('resize'))},[loaded,draft?.lang]);
 if(!draft)return <main className="page"><p role="status">Otwórz podgląd z panelu zarządzania HP.</p></main>;
 const lang=draft.lang,t=(value:string)=>lang==='en'?(en[value]??value):value;
 const blockLink=(event:MouseEvent)=>{if(event.target instanceof Element&&event.target.closest('a')){event.preventDefault();event.stopPropagation()}};
 return <PreviewLanguageContext.Provider value={lang}><div onClickCapture={blockLink} onAuxClickCapture={blockLink} onContextMenuCapture={blockLink}>
 <StorefrontHeader previewOnly compactCategories={menu.compactCategories} lang={lang} query="" count={0} onQuery={noop} onHome={noop} onSearchSubmit={noop} onLanguageChange={noop} onGarage={noop} onCart={noop} mobileMenu={menu.mobileMenu} setMobileMenu={menu.setMobileMenu} activeFmicRoot={menu.activeFmicRoot} setActiveFmicRoot={menu.setActiveFmicRoot} activeFmicSub={menu.activeFmicSub} setActiveFmicSub={menu.setActiveFmicSub} onOpenCatalogPath={noop} onMotoLab={noop}/>
 {(catalogState==='error'||featuredError)&&<p role="alert" style={{padding:12}}>Nie udało się pobrać części danych katalogu. Podgląd może być niepełny.</p>}
 <HomeSections homepage={draft.homepage} lang={lang} products={products} catalogState={catalogState} translate={t} previewFeatured={{items:featured}}/>
 <StorefrontFooter lang={lang}/>
 </div></PreviewLanguageContext.Provider>;
}
