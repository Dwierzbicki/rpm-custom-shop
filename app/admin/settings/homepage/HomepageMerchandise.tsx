'use client';
import {useEffect,useState} from 'react';
import {ArrowUp,ArrowDown,Plus,Trash2} from 'lucide-react';
import {categoryPath,manualCategoryOptions} from '../../../category-routing';
import {HOMEPAGE_CATEGORY_IMAGES,type HomepageSettings,type HomepageCategory} from '../../../lib/homepage-settings';
import type {HomepageProduct} from '../../../lib/homepage-merchandise-db';
const endpoint='/api/admin/settings/homepage/products';
const imageLabels={turbo:'Turbo',cooling:'Chłodzenie',exhaust:'Wydech',intake:'Dolot',fuel:'Paliwo',brakes:'Hamulce',detail:'Detailing',drivetrain:'Napęd',ecu:'Elektronika',other:'Pozostałe',seat:'Wnętrze'};
export default function HomepageMerchandise({value,disabled,onChange}:{value:HomepageSettings;disabled:boolean;onChange:(v:HomepageSettings)=>void}){
 const [query,setQuery]=useState(''),[results,setResults]=useState<HomepageProduct[]>([]),[known,setKnown]=useState<Record<string,HomepageProduct>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const skusKey=JSON.stringify(value.featured.skus);
 useEffect(()=>{
  const skus=JSON.parse(skusKey) as string[];if(!skus.length)return;
  const controller=new AbortController();const params=new URLSearchParams();skus.forEach(s=>params.append('sku',s));
  fetch(endpoint+'?'+params,{signal:controller.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!controller.signal.aborted)setKnown(old=>{const next={...old};skus.forEach(s=>delete next[s]);for(const p of data.items??[])next[p.sku]=p;return next})}).catch(()=>{});
  return()=>controller.abort();
 },[skusKey]);
 useEffect(()=>{
  const q=query.trim();setResults([]);setError('');if(q.length<2){setBusy(false);return}
  const controller=new AbortController();setBusy(true);
  const timer=setTimeout(()=>{fetch(endpoint+'?'+new URLSearchParams({q}),{signal:controller.signal,cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Błąd katalogu');return data.items as HomepageProduct[]}).then(items=>{if(!controller.signal.aborted){setResults(items);setKnown(old=>({...old,...Object.fromEntries(items.map(p=>[p.sku,p]))}))}}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setBusy(false)})},300);
  return()=>{clearTimeout(timer);controller.abort()};
 },[query]);
 function reorder<T>(items:T[],i:number,delta:number){const next=[...items],to=i+delta;if(to>=0&&to<next.length)[next[i],next[to]]=[next[to],next[i]];return next}
 const setSkus=(skus:string[])=>onChange({...value,featured:{mode:value.featured.mode,skus}});
 const setCategory=(i:number,patch:Partial<HomepageCategory>)=>onChange({...value,categories:value.categories.map((c,index)=>index===i?{...c,...patch}:c)});
 return <>
 <fieldset className="rpm-settings-card rpm-homepage-merch" disabled={disabled}><legend>Polecane produkty</legend>
 <label>Tryb rekomendacji<select aria-label="Tryb rekomendacji" value={value.featured.mode} onChange={e=>onChange({...value,featured:{...value.featured,mode:e.target.value==='manual'?'manual':'auto'}})}><option value="auto">Automatyczny – obecne rekomendacje</option><option value="manual">Ręczny wybór</option></select></label>
 {value.featured.mode==='manual'&&<><p>Wybierz od 1 do 6 produktów. Aktualna cena i dostępność są pobierane z katalogu. Niedostępne pozycje nie są pokazywane.</p>
 <label>Szukaj produktu po nazwie lub SKU<input aria-label="Szukaj produktu do polecanych" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/></label>
 {busy&&<p role="status">Wyszukiwanie…</p>}{error&&<p role="alert">{error}</p>}
 {results.length>0&&<ul className="rpm-homepage-picks">{results.map(p=><li key={p.sku}><div><strong>{p.name}</strong><small>{p.source} · {p.sku} · {Number(p.proposed_gross).toFixed(2)} zł</small></div><button type="button" className="outline" aria-label={'Dodaj '+p.sku} disabled={value.featured.skus.includes(p.sku)||value.featured.skus.length>=6} onClick={()=>setSkus([...value.featured.skus,p.sku])}><Plus size={16}/></button></li>)}</ul>}
 {!busy&&!error&&query.trim().length>=2&&!results.length&&<p>Brak dostępnych produktów.</p>}
 <h3>Wybrane produkty ({value.featured.skus.length}/6)</h3><ol className="rpm-homepage-picks">{value.featured.skus.map((sku,i)=><li key={sku}><div><strong>{known[sku]?.name??sku}</strong><small>{sku}{known[sku]?' · '+known[sku].source:' · Sprawdź dostępność'}</small></div><div className="rpm-homepage-section-actions"><button type="button" className="outline" aria-label={'Produkt wyżej: '+sku} disabled={i===0} onClick={()=>setSkus(reorder(value.featured.skus,i,-1))}><ArrowUp size={16}/></button><button type="button" className="outline" aria-label={'Produkt niżej: '+sku} disabled={i===value.featured.skus.length-1} onClick={()=>setSkus(reorder(value.featured.skus,i,1))}><ArrowDown size={16}/></button><button type="button" className="outline" aria-label={'Usuń '+sku} onClick={()=>setSkus(value.featured.skus.filter(s=>s!==sku))}><Trash2 size={16}/></button></div></li>)}</ol>
 {!value.featured.skus.length&&<p role="status">Wybierz co najmniej jeden produkt, aby opublikować.</p>}</>}
 </fieldset>
 <fieldset className="rpm-settings-card rpm-homepage-merch" disabled={disabled}><legend>Promowane kategorie</legend><p>Sześć kafelków w kolejności widocznej na stronie. Wybierz kategorię z katalogu i zdjęcie z istniejącej biblioteki.</p>
 <ol className="rpm-homepage-category-editor">{value.categories.map((c,i)=><li key={i}><div className="rpm-homepage-category-top"><strong>Kafelek {i+1}</strong><div className="rpm-homepage-section-actions"><button type="button" className="outline" aria-label={'Kategoria wyżej '+(i+1)} disabled={i===0} onClick={()=>onChange({...value,categories:reorder(value.categories,i,-1)})}><ArrowUp size={16}/></button><button type="button" className="outline" aria-label={'Kategoria niżej '+(i+1)} disabled={i===5} onClick={()=>onChange({...value,categories:reorder(value.categories,i,1)})}><ArrowDown size={16}/></button></div></div>
 <label>Kategoria<select value={categoryPath(c.path)} onChange={e=>{const path=manualCategoryOptions.find(p=>categoryPath(p)===e.target.value);if(path)setCategory(i,{path,pl:(path.at(-1)??'').slice(0,40),en:''})}}>{manualCategoryOptions.map(path=><option key={categoryPath(path)} value={categoryPath(path)} disabled={value.categories.some((other,j)=>j!==i&&categoryPath(other.path)===categoryPath(path))}>{path.join(' → ')}</option>)}</select></label>
 <div className="rpm-homepage-category-labels"><label>Nazwa PL<input required maxLength={40} value={c.pl} onChange={e=>setCategory(i,{pl:e.target.value})}/></label><label>Nazwa EN<input required maxLength={40} value={c.en} onChange={e=>setCategory(i,{en:e.target.value})}/></label></div>
 <label>Zdjęcie<select value={c.image} onChange={e=>setCategory(i,{image:e.target.value as HomepageCategory['image']})}>{HOMEPAGE_CATEGORY_IMAGES.map(image=><option key={image} value={image}>{imageLabels[image]}</option>)}</select></label><img src={'/category-photos/'+c.image+'.webp'} alt="" width={100} height={60} loading="lazy"/></li>)}</ol>
 </fieldset></>;
}
