'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import {en} from '../../../lib/translations';
export const LANGUAGE_EVENT='rpm-language-change';
export const PreviewLanguageContext=createContext<'pl'|'en'|null>(null);
export function useStorefrontLanguage(){
 const preview=useContext(PreviewLanguageContext);
 const [storedLang,setLang]=useState<'pl'|'en'>('pl');
 const lang=preview??storedLang;
 const t=(value:string)=>lang==='en'?(en[value]??value):value;
 const changeLang=(next:'pl'|'en')=>{if(preview)return;setLang(next);try{localStorage.setItem('rpm-language',next)}catch{}document.documentElement.lang=next;window.dispatchEvent(new Event(LANGUAGE_EVENT));};
 useEffect(()=>{if(preview)return;const sync=()=>{try{const saved=localStorage.getItem('rpm-language');if(saved==='en'||saved==='pl'){setLang(saved);document.documentElement.lang=saved}}catch{}};sync();window.addEventListener(LANGUAGE_EVENT,sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener(LANGUAGE_EVENT,sync);window.removeEventListener('storage',sync)}},[preview]);
 return {lang,t,changeLang};
}
