'use client';
import {intercoolerGroups,intercoolerPeer} from '../../lib/fmic-category-membership';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import {RecentParts} from './RecentParts';
import FmicListingCard from './FmicListingCard';
import RpmLoader from '../shared/RpmLoader';
import type {ListingProduct} from '../../lib/listing-card-variants';
import {useEffect,useRef,useState,type MouseEvent} from 'react';
import {listingScope,readListingSnapshot,withListingSnapshot,type ListingSnapshot} from '../../lib/listing-history';
import {Search,SlidersHorizontal,ChevronLeft,ChevronRight,Package,Grid2X2,List,X} from 'lucide-react';
import '../../styles/fmic-listing.css';
import FmicProductPreview from './FmicProductPreview';
import {productPath} from '../../lib/product-path';
import {categoryPath,resolveCategoryPath} from '../../category-routing';
import {buildSearchTree,searchCategoryHref,visibleCategories,type CategoryCount,type CategoryNode} from '../../lib/search-category-tree';
type BranchProps={current:string;query:string;onSelect:(event:MouseEvent<HTMLAnchorElement>,path:string)=>void};
function SearchBranches({nodes,current,query,onSelect,limit=5}:{nodes:CategoryNode[];limit?:number}&BranchProps){
 const {t}=useStorefrontLanguage();
 const [showAll,setShowAll]=useState(false);
 const shown=visibleCategories(nodes,resolveCategoryPath(current)??[],limit,showAll);
 return <>{shown.map(node=><SearchBranch key={node.name} node={node} current={current} query={query} onSelect={onSelect}/>)}{nodes.length>limit&&<button className="fplp-more-categories" type="button" aria-expanded={showAll} onClick={()=>setShowAll(v=>!v)}>{showAll?t('Pokaż mniej'):t('Pokaż więcej (')+(nodes.length-limit)+')'}</button>}</>
}
function SearchBranch({node,current,query,onSelect}:{node:CategoryNode}&BranchProps){
 const {t}=useStorefrontLanguage();
 const href=categoryPath(node.path);
 const active=current===href||current.startsWith(href+'/');
 const [manual,setManual]=useState<boolean|null>(null);
 useEffect(()=>{setManual(null)},[current]);
 const expanded=manual??active;
 return <div className="fplp-category-branch"><div className="fplp-category-row">{node.children.length>0?<button type="button" aria-label={(expanded?t('Zwiń '):t('Rozwiń '))+t(node.name)} aria-expanded={expanded} onClick={()=>setManual(!expanded)}><ChevronRight size={14} style={{transform:expanded?'rotate(90deg)':'none'}}/></button>:<span className="fplp-category-spacer"/>}<a aria-current={current===href?'page':undefined} href={searchCategoryHref(href,query)} onClick={e=>{if(node.children.length&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0)setManual(true);onSelect(e,href)}}><span>{t(node.name)}</span><small>{node.count.toLocaleString('pl-PL')}</small></a></div>{expanded&&node.children.length>0&&<div className="fplp-category-children"><SearchBranches nodes={node.children} current={current} query={query} onSelect={onSelect}/></div>}</div>
}
type Facet={key:string;label:string;options:{value:string;count:number}[]};
function ProducerFilter({facet,value,onChange}:{facet:Facet;value:string;onChange:(value:string)=>void}){
 const {t}=useStorefrontLanguage();
 const [query,setQuery]=useState(''),[expanded,setExpanded]=useState(false);
 const options=facet.options.filter(o=>o.value.toLocaleLowerCase('pl').includes(query.toLocaleLowerCase('pl')));
 const rpm=options.find(o=>o.value==='RPM Custom');
 const prioritized=rpm?[rpm,...options.filter(o=>o!==rpm)]:options;
 const shown=expanded||query?prioritized:prioritized.slice(0,6);
 return <details className="fplp-filter-section" open><summary>{t("Producent")}</summary><div className="fplp-brand-search"><Search size={15}/><input aria-label={t("Szukaj producenta")} placeholder={t("Szukaj producenta…")} value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="fplp-brand-options"><label className="fplp-brand-option"><input type="radio" name="fplp-producer" checked={!value} onChange={()=>onChange('')}/>{t("Wszyscy producenci")}</label>{value&&!shown.some(o=>o.value===value)&&<label className="fplp-brand-option"><input type="radio" name="fplp-producer" checked readOnly/>{value}<small>{facet.options.find(o=>o.value===value)?.count??0}</small></label>}{shown.map(o=><label className="fplp-brand-option" key={o.value}><input type="radio" name="fplp-producer" checked={value===o.value} onChange={()=>onChange(o.value)}/><span>{o.value}</span><small>{o.count.toLocaleString('pl-PL')}</small></label>)}{!options.length&&<small>{t("Brak pasujących producentów")}</small>}</div>{!query&&options.length>6&&<button className="fplp-more-categories" type="button" onClick={()=>setExpanded(v=>!v)}>{expanded?t('Pokaż mniej'):t('Pokaż więcej (')+(options.length-6)+')'}</button>}</details>
}
type Result={filterQuery?:string;filtersPending?:boolean;includesManual?:boolean;categories?:CategoryCount[];facets?:Facet[];items:ListingProduct[];total:number;page:number;size:number;path:string[]};
function FilterChip({label,onRemove}:{label:string;onRemove:()=>void}){
 const {t}=useStorefrontLanguage();
 return <button className="fplp-chip" type="button" aria-label={t("Usuń filtr")+": "+label} onClick={onRemove}>{label}<X size={14} aria-hidden="true"/></button>;
}

export default function FmicPreview({pathname,lang,sort,globalQuery='',onCategorySelect}:{pathname:string;lang:'pl'|'en';sort:string;globalQuery?:string;onCategorySelect:(path:string,query:string)=>void}){
 const {t}=useStorefrontLanguage();
 const [data,setData]=useState<Result|null>(null),[page,setPage]=useState(1),[q,setQ]=useState(globalQuery),[search,setSearch]=useState(globalQuery),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [filterState,setFilterState]=useState<'ready'|'pending'|'error'>('ready');
 const [filterRetry,setFilterRetry]=useState(0);
 const [retry,setRetry]=useState(0);
 const [priceAttempted,setPriceAttempted]=useState(false);
 const [stock,setStock]=useState('all'),[order,setOrder]=useState(sort),[filtersOpen,setFiltersOpen]=useState(false),[layout,setLayout]=useState('grid');
 const [facets,setFacets]=useState<Facet[]>([]),[selected,setSelected]=useState<Record<string,string>>({}),[min,setMin]=useState(''),[max,setMax]=useState(''),[price,setPrice]=useState({min:'',max:''});
 const invalidPrice=!!min&&!!max&&Number(min)>Number(max);
 const priceError=priceAttempted&&invalidPrice;
 const minPriceInput=useRef<HTMLInputElement>(null);
 const [categories,setCategories]=useState<CategoryCount[]>([]),[treeOpen,setTreeOpen]=useState(true);
 const [sku,setSku]=useState('');
 const [choices,setChoices]=useState<Record<string,string>>({}),[readyScope,setReadyScope]=useState<string|null>(null);
 const scope=listingScope(pathname,globalQuery);
 const restoreScroll=useRef<number|null>(null);
 const filterToggle=useRef<HTMLButtonElement>(null);
 function closeFilters(){
  setFiltersOpen(false);
  filterToggle.current?.focus();
 }
 useEffect(()=>{const sync=()=>setSku(new URLSearchParams(window.location.search).get('sku')??'');sync();window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[pathname]);
 function openProduct(next:string,name?:string){persistListing();const item=data?.items.find(p=>p.sku===next);window.location.assign(productPath(name??item?.name??'czesc',next))}
 function closeProduct(){const url=new URL(window.location.href);url.searchParams.delete('sku');window.history.pushState({},'',url.pathname+url.search);setSku('');window.scrollTo({top:0})}
 const path=resolveCategoryPath(pathname);
 // Restore this history entry before issuing the first listing request.
 useEffect(()=>{
  if(!resolveCategoryPath(pathname)){setReadyScope(null);return}
  const saved=readListingSnapshot(window.history.state,scope);
  setData(null);setFacets([]);setCategories([]);setPage(saved?.page??1);
  setQ(saved?.search??globalQuery);setSearch(saved?.search??globalQuery);
  setStock(saved?.stock??'all');setOrder(saved?.order??sort);setLayout(saved?.layout??'grid');
  setSelected(saved?.selected??{});setMin(saved?.price.min??'');setMax(saved?.price.max??'');setPrice(saved?.price??{min:'',max:''});
  setPriceAttempted(false);setChoices(saved?.choices??{});setTreeOpen(saved?.treeOpen??true);setFiltersOpen(false);
  restoreScroll.current=saved?saved.scrollY:null;
  setSku(new URLSearchParams(window.location.search).get('sku')??'');setReadyScope(scope);
 },[scope]);
 function persistListing(){
  if(readyScope!==scope||!resolveCategoryPath(pathname)||window.location.pathname!==pathname||new URLSearchParams(window.location.search).get('sku'))return;
  if((new URLSearchParams(window.location.search).get('q')??'')!==globalQuery)return;
  const snapshot:ListingSnapshot={scope,page,search,stock,order,layout,selected,price,choices,treeOpen,scrollY:restoreScroll.current??window.scrollY};
  try{window.history.replaceState(withListingSnapshot(window.history.state,snapshot),'')}catch{/* normal navigation still works */}
 }
 useEffect(()=>{
  persistListing();window.addEventListener('pagehide',persistListing);
  return()=>window.removeEventListener('pagehide',persistListing);
 },[readyScope,scope,page,search,stock,order,layout,selected,price,choices,treeOpen,sku]);
 useEffect(()=>{
  if(!data||busy||readyScope!==scope||restoreScroll.current===null)return;
  const target=restoreScroll.current;
  const frame=requestAnimationFrame(()=>{window.scrollTo({top:target,behavior:'instant'});restoreScroll.current=null;persistListing()});
  return()=>cancelAnimationFrame(frame);
 },[data,busy,readyScope,scope]);
 function selectCategory(e:MouseEvent<HTMLAnchorElement>,next:string){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();if(next===pathname)return;setPage(1);setSelected({});setFacets([]);setData(null);setBusy(true);onCategorySelect(next,search)}
 useEffect(()=>{
 if(readyScope!==scope||sku||new URLSearchParams(window.location.search).has('sku')||!resolveCategoryPath(pathname))return;
 const controller=new AbortController();setBusy(true);setError('');setData(null);
 const params=new URLSearchParams({category:pathname,page:String(page),q:search,sort:order,stock,...selected,...price});
 setFilterState('ready');
 if(pathname==='/sklep'&&!search)params.set('part','cards');
 fetch('/api/catalog/fmic?'+params,{cache:'no-store',signal:controller.signal}).then(async r=>{
  if(!r.ok)throw Error(r.status===401?'Zaloguj się do sklepu.':'Nie udało się pobrać produktów FMIC.');
  return await r.json() as Result;
 }).then(d=>{
  if(controller.signal.aborted)return;
  const last=Math.max(1,Math.ceil(Number(d.total)/Math.max(1,Number(d.size)||24)));
  if(page>last){setPage(last);return}
  if(d.filtersPending)params.set('part','filters');
  setData(d.filtersPending?{...d,filterQuery:params.toString()}:d);
  if(d.filtersPending)setFilterState('pending');
  else{setFacets(d.facets??[]);setCategories(d.categories??[])}
 }).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
 return()=>controller.abort();
 },[readyScope,scope,pathname,page,search,order,stock,selected,price,sku,retry]);
 // Ancillary counts must never replace a usable grid with an error.
 useEffect(()=>{
  if(!data?.filterQuery||busy||sku||readyScope!==scope||pathname!=='/sklep'||search)return;
  const controller=new AbortController();
  const params=data.filterQuery;
  setFilterState('pending');
  fetch('/api/catalog/fmic?'+params,{cache:'no-store',signal:controller.signal})
   .then(async r=>{if(!r.ok)throw Error();return await r.json() as Pick<Result,'facets'|'categories'>})
   .then(d=>{if(!controller.signal.aborted){setFacets(d.facets??[]);setCategories(d.categories??[]);setFilterState('ready')}})
   .catch(()=>{if(!controller.signal.aborted)setFilterState('error')});
  return()=>controller.abort();
 },[data,busy,sku,scope,readyScope,pathname,search,filterRetry]);
 if(sku&&path)return <FmicProductPreview key={sku} sku={sku} onBack={closeProduct} onOpen={openProduct}/>;
 if(!path)return <p>{t("Wybierz kategorię z menu, aby zobaczyć produkty FMIC.")}</p>;
 const pages=Math.max(1,Math.ceil((data?.total??0)/(data?.size??24)));
 const title=search?'Wyniki wyszukiwania: '+search+(path.length?' · '+path.at(-1):''):(path.at(-1)??'Wszystkie produkty');
 const tree=buildSearchTree(categories);
 const activeFacets=Object.entries(selected).filter(([,value])=>value);
 const hasPrice=Boolean(price.min||price.max);
 const activeFilterCount=activeFacets.length+Number(stock!=='all')+Number(hasPrice)+Number(Boolean(search));
 const go=(next:number)=>{restoreScroll.current=null;setPage(next);window.scrollTo({top:0,behavior:'smooth'})};
 const reset=()=>{setPriceAttempted(false);setQ(globalQuery);setSearch(globalQuery);setStock('all');setPage(1);setOrder('featured');setSelected({});setMin('');setMax('');setPrice({min:'',max:''})};
 const pageNumbers=Array.from(new Set([1,...Array.from({length:5},(_,i)=>page+i-2).filter(n=>n>1&&n<pages),pages])).sort((a,b)=>a-b);
 const availableOnly=<button type="button" className="fplp-available-only" title={lang==='en'?'Listed as available in the catalog. Supplier stock requires confirmation.':'Dostępne według katalogu. Stan u dostawcy wymaga potwierdzenia.'} aria-pressed={stock==='available'} onClick={()=>{setStock(stock==='available'?'all':'available');setPage(1)}}><i aria-hidden="true"/>{lang==='en'?'Listed in stock':'Dostępne wg katalogu'}</button>;
 return <section className="fmic-plp">
 <nav className="fplp-crumbs" aria-label={t("Ścieżka kategorii")}><a href="/sklep">{t("Sklep")}</a>{path.map((name,i)=><span key={i}><ChevronRight size={13}/>{i===path.length-1?<strong>{t(name)}</strong>:<a href={searchCategoryHref(categoryPath(path.slice(0,i+1)),search)} onClick={e=>selectCategory(e,categoryPath(path.slice(0,i+1)))}>{t(name)}</a>}</span>)}</nav>
 <header className="fplp-heading"><h1>{search?<>{t("Wyniki wyszukiwania: ")}<em>„{search}”</em>{path.length>0&&<span className="fplp-title-category"> / {t(path.at(-1)??'')}</span>}</>:t(title)}</h1></header>
 {intercoolerPeer(path)&&<nav aria-label={lang==='en'?'Intercooler types':'Rodzaje intercoolerów'} style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:16}}>
  {[null,...intercoolerGroups].map(group=>{
   const label=group?.[path[1]==='Intercooler'?0:1];
   const href=categoryPath([...path.slice(0,2),...(label?[label]:[])]);
   const active=href===categoryPath(path);
   return <a key={href} href={searchCategoryHref(href,search)} aria-current={active?'page':undefined} onClick={e=>selectCategory(e,href)}
    style={{display:'inline-flex',alignItems:'center',padding:'6px 12px',minHeight:44,borderRadius:8,border:'1px solid '+(active?'#ff7180':'#48505d'),background:active?'#922337':'#191e26',color:'#fff',fontSize:14}}>
    {lang==='en'?(group?.[2]??'All'):(label??'Wszystkie')}
   </a>;
  })}
 </nav>}
 {search&&tree.length>0&&<nav className="fplp-quick-categories" aria-label={t("Szybkie kategorie")}><a aria-current={!path.length?'page':undefined} href={searchCategoryHref('/sklep',search)} onClick={e=>selectCategory(e,'/sklep')}><Grid2X2 size={17}/> {t("Wszystkie")}</a>{tree.map(node=>{const href=categoryPath(node.path);return <a key={href} aria-current={pathname===href||pathname.startsWith(href+'/')?'page':undefined} href={searchCategoryHref(href,search)} onClick={e=>selectCategory(e,href)}><Package size={16}/>{t(node.name)}<small>{node.count.toLocaleString('pl-PL')}</small></a>})}</nav>}
 <div className="fplp-layout">
 <div className="fplp-mobile-tools"><button ref={filterToggle} type="button" className="fplp-mobile-filter" aria-expanded={filtersOpen} aria-controls="fplp-filters" onClick={()=>setFiltersOpen(v=>!v)}>
 <SlidersHorizontal size={17} aria-hidden="true"/> {t("Filtry")}{activeFilterCount>0&&<span>{activeFilterCount}</span>}
 </button>{availableOnly}</div>
 <aside id="fplp-filters" className={'fplp-filters '+(filtersOpen?'is-open':'')} aria-label={t("Filtry")}
 onKeyDown={e=>{if(e.key==='Escape'&&filtersOpen){e.preventDefault();closeFilters()}}}><div className="fplp-filter-heading"><strong><SlidersHorizontal size={17}/> {t("Filtry")}</strong><button type="button" onClick={reset}>{t("Wyczyść wszystko")}</button></div>
 <form onSubmit={e=>{e.preventDefault();setPage(1);setSelected({});setFacets([]);setSearch(q.trim());if(filtersOpen)closeFilters()}}><label htmlFor="fplp-search">{t("Szukaj produktów")}</label><div className="fplp-search"><input id="fplp-search" placeholder={t("Nazwa, SKU, EAN")} value={q} onChange={e=>setQ(e.target.value)} maxLength={120}/><button aria-label={t("Szukaj")} type="submit"><Search size={17}/></button></div></form>
 {filterState==='pending'&&<small className="fplp-filter-status" role="status">{lang==='en'?'Updating filters…':'Ładowanie filtrów…'}</small>}
 {filterState==='error'&&<button type="button" className="fplp-filter-retry" onClick={()=>setFilterRetry(n=>n+1)}>{lang==='en'?'Reload filters':'Wczytaj filtry ponownie'}</button>}
 {(search||!path.length)&&tree.length>0&&<nav className="fplp-search-tree" aria-label={t("Kategorie wyników")}><button type="button" className="fplp-tree-toggle" aria-expanded={treeOpen} onClick={()=>setTreeOpen(v=>!v)}>{t(search?'Pasujące kategorie':'Kategorie')} <ChevronRight size={15} style={{transform:treeOpen?'rotate(90deg)':'none'}}/></button>{treeOpen&&<><a className="fplp-all-categories" aria-current={!path.length?'page':undefined} href={searchCategoryHref('/sklep',search)} onClick={e=>selectCategory(e,'/sklep')}>{t("Wszystkie kategorie")}</a><SearchBranches nodes={tree} current={pathname} query={search} onSelect={selectCategory} limit={6}/></>}</nav>}
 <fieldset><legend>{t("Dostępność")}</legend>{[['all','Wszystkie produkty'],['available','Dostępne'],['unavailable','Niedostępne']].map(([v,label])=><label className="fplp-radio" key={v}><input type="radio" name="stock" checked={stock===v} onChange={()=>{setStock(v);setPage(1)}}/>{t(label)}</label>)}</fieldset>
 <form className="fplp-price" onSubmit={e=>{e.preventDefault();setPriceAttempted(true);if(invalidPrice){minPriceInput.current?.focus();return}setPriceAttempted(false);setPrice({min,max});setPage(1)}}><label>{t("Cena brutto (zł)")}</label><div><input ref={minPriceInput} aria-invalid={priceError||undefined} aria-describedby={priceError?"fplp-price-error":undefined} aria-label={t("Cena od")} placeholder={t("Od")} type="number" min="0" step="0.01" value={min} onChange={e=>setMin(e.target.value)}/><input aria-invalid={priceError||undefined} aria-describedby={priceError?"fplp-price-error":undefined} aria-label={t("Cena do")} placeholder={t("Do")} type="number" min="0" step="0.01" value={max} onChange={e=>setMax(e.target.value)}/></div>{priceError&&<p id="fplp-price-error" role="alert" className="fplp-price-error">{lang==='en'?'Minimum price must not exceed maximum price.':'Cena minimalna nie może być wyższa od maksymalnej.'}</p>}<button className="outline" type="submit">{t("Zastosuj")}</button></form>
 {facets.map(f=>f.key==='producer'?<ProducerFilter key={f.key} facet={f} value={selected[f.key]??''} onChange={value=>{setSelected(old=>({...old,[f.key]:value}));setPage(1)}}/>:<label key={f.key} className="fplp-facet"><span>{t(f.label)}</span><select value={selected[f.key]??''} onChange={e=>{setSelected(old=>({...old,[f.key]:e.target.value}));setPage(1)}}><option value="">{t("Wszystkie")}</option>{selected[f.key]&&!f.options.some(o=>o.value===selected[f.key])&&<option value={selected[f.key]}>{f.key==='color'?t(selected[f.key]):selected[f.key]} (0)</option>}{f.options.map(o=><option key={o.value} value={o.value}>{f.key==='color'?t(o.value):o.value} ({o.count})</option>)}</select></label>)}
 <button type="button" className="fplp-mobile-filter-done" onClick={closeFilters}>{t("Pokaż wyniki")}</button>
 </aside>
 <div className="fplp-main" aria-busy={busy}><div className="fplp-toolbar"><span className="fplp-count" aria-live="polite">{data?<>{data.items.length>0&&<span className="fplp-window">{((page-1)*data.size+1).toLocaleString('pl-PL')}–{((page-1)*data.size+data.items.length).toLocaleString('pl-PL')}{lang==='en'?' of ':' z '}</span>}<strong>{data.total.toLocaleString('pl-PL')}</strong> {lang==='en'?'products':'produktów'}</>:busy?t('Ładowanie…'):''}</span>{availableOnly}<label className="fplp-sort"><span>{t("Sortuj:")}</span><select value={order} onChange={e=>{setOrder(e.target.value);setPage(1)}}><option value="featured">{t("Domyślnie")}</option><option value="priceAsc">{t("Cena rosnąco")}</option><option value="priceDesc">{t("Cena malejąco")}</option></select></label><div className="fplp-view"><button aria-label={t("Widok siatki")} aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}><Grid2X2 size={17}/></button><button aria-label={t("Widok listy")} aria-pressed={layout==='list'} onClick={()=>setLayout('list')}><List size={17}/></button></div></div>
 <div className="fplp-active-filters">{activeFilterCount>0&&<span>{t("Aktywne filtry:")}</span>}
 {search&&<FilterChip label={search} onRemove={()=>{setQ('');setSearch('');setSelected({});setFacets([]);setPage(1)}}/>}
 {activeFacets.map(([key,value])=><FilterChip key={key} label={t(facets.find(f=>f.key===key)?.label??key)+': '+(key==='color'?t(value):value)} onRemove={()=>{setSelected(old=>{const next={...old};delete next[key];return next});setPage(1)}}/>)}
 {stock!=='all'&&<FilterChip label={stock==='available'?t('Dostępne'):t('Niedostępne')} onRemove={()=>{setStock('all');setPage(1)}}/>}
 {hasPrice&&<FilterChip label={t('Cena: ')+(price.min||'0')+' – '+(price.max||t('bez limitu'))+' zł'} onRemove={()=>{setMin('');setMax('');setPrice({min:'',max:''});setPage(1)}}/>}</div>
 {error&&<div className="fplp-empty"><p role="alert">{t(error)}</p><button type="button" className="outline" onClick={()=>{setError('');setBusy(true);setRetry(v=>v+1)}}>{lang==='en'?'Try again':'Spróbuj ponownie'}</button></div>}
 {busy&&<RpmLoader variant="section" lang={lang} title={lang==='en'?'Loading products':'Ładowanie produktów'} description={lang==='en'?'Retrieving the latest catalog data.':'Pobieramy produkty z katalogu.'} skeleton/>}
 {data&&<><div className={'fplp-grid '+(layout==='list'?'fplp-list':'')}>{data.items.map(p=><FmicListingCard key={p.variant_family_id??p.sku} product={p} lang={lang} chosen={p.variant_family_id?choices[p.variant_family_id]:undefined} onChoose={next=>{if(p.variant_family_id){const id=p.variant_family_id;setChoices(old=>Object.fromEntries([...Object.entries(old).filter(([key])=>key!==id),[id,next]].slice(-200)))}}} onOpen={openProduct}/>)}</div>
 {!data.items.length&&<div className="fplp-empty"><Package size={32}/><h2>{t("Brak produktów")}</h2><p>{t("Zmień kryteria wyszukiwania.")}</p><button className="outline" onClick={reset}>{t("Wyczyść filtry")}</button></div>}
 {pages>1&&<nav className="fplp-pagination" aria-label={t("Paginacja")}><button aria-label={t("Poprzednia strona")} disabled={page<=1||busy} onClick={()=>go(page-1)}><ChevronLeft size={18}/></button>{pageNumbers.map((n,i)=><span key={n}>{i>0&&n-pageNumbers[i-1]>1&&<small>…</small>}<button aria-current={n===page?'page':undefined} disabled={busy} onClick={()=>go(n)}>{n}</button></span>)}<button aria-label={t("Następna strona")} disabled={page>=pages||busy} onClick={()=>go(page+1)}><ChevronRight size={18}/></button></nav>}</>}
 <RecentParts en={lang==='en'}/></div></div></section>
}
