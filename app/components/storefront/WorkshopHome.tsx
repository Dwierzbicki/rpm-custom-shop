'use client';
import type {HomepageSettings} from '../../lib/homepage-settings';
import type {EngineLink} from './ManifoldHero';
import HomeSections from './HomeSections';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import './workshop-home.css';

export default function WorkshopHome({homepage,configurator,engines}:{engines?:EngineLink[];homepage:HomepageSettings;configurator:boolean}){
 const {lang,t,changeLang}=useStorefrontLanguage();
 const en=lang==='en';
 return <div className="workshop-home">
  <header className="workshop-nav">
   <a href="/" aria-label="RPM Custom"><img src="/optimized/logo.webp" width="132" height="45" alt="RPM Custom"/></a>
   <nav aria-label={en?'Navigation':'Nawigacja'}>
    <a href="#rpm-home-manifolds">{en?'Manifolds':'Kolektory'}</a>
    <a href="#rpm-custom-home">{en?'Projects':'Realizacje'}</a>
    <a href="#rpm-motolab">MotoLab</a>
    <a href="#kontakt">{en?'Contact':'Kontakt'}</a>
   </nav>
   <button type="button" onClick={()=>changeLang(en?'pl':'en')} aria-label={en?'Polski':'English'}>{en?'PL':'EN'}</button>
   {configurator&&<a className="primary" href="/konfigurator">{en?'Configurator':'Konfigurator'}</a>}
  </header>
  <HomeSections engines={engines} workshopOnly configurator={configurator} lang={lang} translate={t} homepage={homepage} products={[]} catalogState="ready"/>
  <footer id="kontakt" className="workshop-contact">
   <strong>RPM Custom</strong>
   <a href="mailto:info@rpmcustom.pl">info@rpmcustom.pl</a>
   <a href="https://m.me/RPMCustomPL">Messenger</a>
   <a href="/autopomoc">{en?'Road assistance':'Pomoc drogowa'}</a>
  </footer>
 </div>;
}
