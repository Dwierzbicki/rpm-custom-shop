'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,History,Search} from 'lucide-react';
import {recentKey,readRecent,viewed,type RecentPart} from '../../lib/recent-parts';
import {productPath} from '../../lib/product-path';
import '../../styles/parts-finder.css';

export function PartsFinder({en}:{en:boolean}){
 const title=en?'Find a part':'Znajdź część';
 return <div className="rpm-find-wrap"><form className="rpm-find" role="search" aria-label={title} action="/sklep" method="get">
  <label htmlFor="rpm-find-query">{title}</label>
  <div><input id="rpm-find-query" name="q" type="search" maxLength={120} required pattern=".*\S.*" placeholder={en?'Part number, brand or name':'Numer części, marka lub nazwa'}/>
  <button type="submit" aria-label={en?'Search catalogue':'Szukaj w katalogu'}><Search size={20} aria-hidden="true"/><span>{en?'Search':'Szukaj'}</span></button></div>
  <a href="/sklep">{en?'All products':'Cały katalog'} <ArrowUpRight size={18} aria-hidden="true"/></a>
 </form></div>;
}

export function RememberParts({sku,name,en}:RecentPart&{en:boolean}){
 const [active,setActive]=useState<boolean|null>(null);
 useEffect(()=>{
  const sync=()=>{
   try{
    const list=readRecent(sessionStorage.getItem(recentKey));
    if(list)sessionStorage.setItem(recentKey,JSON.stringify(viewed(list,{sku,name})));
    setActive(!!list);
   }catch{setActive(null)}
  };
  sync();window.addEventListener('pageshow',sync);
  return ()=>window.removeEventListener('pageshow',sync);
 },[sku,name]);
 if(active===null)return null;
 return <label className="rpm-remember"><input type="checkbox" checked={active} onChange={e=>{
  try{
   if(e.target.checked)sessionStorage.setItem(recentKey,JSON.stringify([{sku,name}]));
   else sessionStorage.removeItem(recentKey);
   setActive(e.target.checked);
  }catch{setActive(null)}
 }}/>{en?'Remember recently viewed parts in this tab':'Zapamiętuj ostatnio oglądane części w tej karcie'}</label>;
}

export function RecentParts({en}:{en:boolean}){
 const [parts,setParts]=useState<RecentPart[]>([]);
 useEffect(()=>{
  const sync=()=>{try{setParts(readRecent(sessionStorage.getItem(recentKey))??[])}catch{setParts([])}};
  sync();window.addEventListener('pageshow',sync);
  return ()=>window.removeEventListener('pageshow',sync);
 },[]);
 if(!parts.length)return null;
 return <section className="rpm-recent" aria-label={en?'Recently viewed':'Ostatnio oglądane'}>
  <div><h2><History size={20} aria-hidden="true"/>{en?'Recently viewed':'Ostatnio oglądane'}</h2>
  <button type="button" onClick={()=>{try{sessionStorage.removeItem(recentKey);setParts([])}catch{}}}>{en?'Clear and disable':'Wyczyść i wyłącz'}</button></div>
  <ul>{parts.map(part=><li key={part.sku}><a href={productPath(part.name,part.sku)}><small>{part.sku}</small><span>{part.name}</span></a></li>)}</ul>
 </section>;
}
