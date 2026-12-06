'use client';
import {ArrowRight,Check,Hexagon,Package,Settings2,Wrench,Scissors} from 'lucide-react';
import type {Product} from '../../data';
import {categoryPath,manualCategoryAliases,manualCategoryPath} from '../../category-routing';
import type {CatalogState} from '../../lib/cart-readiness';
import {MOTOLAB_TOOLS} from '../../lib/motolab-tools';
import ProductCard from './ProductCard';
import CommunitySection from './CommunitySection';
import BrandCarousel from './BrandCarousel';
import HomeCatCams from './HomeCatCams';
import MessengerLink from './MessengerLink';
import CustomProjectPhoto from './CustomProjectSlider';

type Props={
 lang:'pl'|'en';
 products:Product[];
 catalogState:CatalogState;
 translate:(label:string)=>string;
};

const categories=[
 {path:manualCategoryAliases.Turbo,pl:'Turbosprężarki',en:'Turbochargers',image:'turbo'},
 {path:manualCategoryAliases.Intercoolery,pl:'Intercoolery',en:'Intercoolers',image:'cooling'},
 {path:['Układ wydechowy'],pl:'Układy wydechowe',en:'Exhaust systems',image:'exhaust'}
];
const manifoldCategory=manualCategoryAliases.Kolektory;
function isRpmManifold(product:Product){
 if(product.brand.trim().toLowerCase()!=='rpm custom')return false;
 const path=manualCategoryPath(product);
 return manifoldCategory.every((name,index)=>path[index]===name);
}
const toolIcons={power:Wrench,cr:Settings2,itb:Package,hardware:Hexagon,tube:Scissors};

export default function HomeSections({lang,products,catalogState,translate:t}:Props){
 const en=lang==='en';
 const manifolds=products.filter(isRpmManifold).slice(0,4);
 const featured=products.filter(product=>!isRpmManifold(product)).slice(0,4);

 return (
<main className="drift-home rpm-hp-v2">
 <section className="drift-hero rpm-hp-hero" aria-labelledby="rpm-home-title">
  <link rel="preload" as="image" href="/optimized/hero.webp" fetchPriority="high"/>
  <div className="drift-hero-photo" aria-hidden="true"/>
  <div className="drift-hero-shade" aria-hidden="true"/>
  <div className="drift-hero-inner">
   <h1 id="rpm-home-title">{en?'Parts for tuning and motorsport':'Części do tuningu i motorsportu'}</h1>
   <p>{en?'Turbochargers, intercoolers and exhaust systems. We design and build turbo manifolds at RPM Custom.':'Turbosprężarki, intercoolery i układy wydechowe. Kolektory turbo projektujemy i wykonujemy w RPM Custom.'}</p>
   <div className="hero-buttons">
    <a className="primary" href="/sklep">{en?'Browse the catalogue':'Przeglądaj katalog'} <ArrowRight size={18} aria-hidden="true"/></a>
    <a className="outline" href="#rpm-home-manifolds">{en?'RPM Custom manifolds':'Kolektory RPM Custom'}</a>
   </div>
  </div>
 </section>

 <nav className="rpm-home-entry section drift-section" aria-labelledby="rpm-home-category-title">
  <div className="section-heading"><h2 id="rpm-home-category-title">{en?'Shop by category':'Przeglądaj kategorie'}</h2></div>
  <div className="rpm-home-category-links">
   {categories.map(({path,image,...label})=><a key={image} href={categoryPath(path)}>
    <img src={'/category-photos/'+image+'.webp'} alt="" width={356} height={215} decoding="async"/>
    <span>{label[lang]}</span><ArrowRight size={18} aria-hidden="true"/>
   </a>)}
  </div>
 </nav>

 <section id="rpm-home-manifolds" className="rpm-home-merch section drift-section" aria-labelledby="rpm-home-manifolds-title">
  <div className="section-heading"><div>
   <h2 id="rpm-home-manifolds-title">{en?'RPM Custom turbo manifolds':'Kolektory turbo RPM Custom'}</h2>
   <p>{en?'Select a manifold for your engine and configure the turbo flange and wastegate on the product page.':'Wybierz kolektor do swojego silnika, a na karcie produktu dopasuj flanszę turbo i wastegate.'}</p>
  </div></div>
  {manifolds.length>0?<div className="products-grid drift-products">{manifolds.map(product=><ProductCard key={product.id} product={product} translate={t}/>)}</div>:
   catalogState==='loading'?<p className="rpm-home-product-status" role="status">{t('Ładowanie produktów')}</p>:
   <p className="rpm-home-product-status">{catalogState==='error'?(en?'We could not load RPM Custom products.':'Nie udało się wczytać produktów RPM Custom.'):(en?'See the full manifold range in the catalogue.':'Pełną ofertę kolektorów znajdziesz w katalogu.')}</p>}
  <div className="rpm-home-merch-actions">
   <a className="outline" href={categoryPath(manifoldCategory)}>{en?'Browse all manifolds':'Wszystkie kolektory'} <ArrowRight size={16} aria-hidden="true"/></a>
   <a className="text-link" href="#rpm-custom-home">{en?'Custom fabrication':'Produkcja na zamówienie'} <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
 </section>

 {featured.length>0&&<section className="rpm-home-merch section drift-section" aria-labelledby="rpm-home-featured-title">
  <div className="section-heading">
   <h2 id="rpm-home-featured-title">{en?'Featured products':'Polecane produkty'}</h2>
   <a className="text-link" href="/sklep">{en?'View all':'Zobacz wszystkie'} <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
  <div className="products-grid drift-products">{featured.map(product=><ProductCard key={product.id} product={product} translate={t}/>)}</div>
 </section>}

 <HomeCatCams lang={lang}/>
 <BrandCarousel lang={lang}/>
 <section id="rpm-motolab" className="rpm-motolab" aria-labelledby="motolab-title">
  <div className="rpm-motolab-glow" aria-hidden="true"/>
  <div className="rpm-motolab-content">
   <span className="rpm-motolab-kicker">RPM CUSTOM / ENGINE CONFIGURATOR</span>
   <h2 id="motolab-title">{"MotoLab"}</h2>
   <h3>{lang==='en'?'YOUR ENGINE. YOUR BUILD.':'TWÓJ SILNIK. TWOJE MOŻLIWOŚCI.'}</h3>
   <p>{lang==='en'?'Explore proven build paths and component recommendations for your engine.':"Wybierz silnik, poznaj możliwe konfiguracje i dobierz komponenty do swojego projektu."}</p>
   <div className="rpm-motolab-benefits"><span><Wrench size={20}/>{lang==='en'?'Engine-specific':'Dopasowane do silnika'}</span><span><Check size={20}/>{lang==='en'?'Component recommendations':'Rekomendacje części'}</span><span><Settings2 size={20}/>{lang==='en'?'Your build goals':'Twój cel mocy'}</span></div>
   <div className="rpm-motolab-tools">{MOTOLAB_TOOLS.map(tool=>{
    const Icon=toolIcons[tool.id];
    return <a key={tool.id} href={tool.href}><Icon size={23} aria-hidden="true"/><strong>{tool.name}</strong><small>{tool[lang]}</small><ArrowRight size={15} aria-hidden="true"/></a>
   })}</div>
  </div>
  <div className="rpm-motolab-photo" aria-hidden="true">
   <img src="/motolab/engine-bay-motorsport.webp" width={1080} height={720} alt="" loading="lazy" decoding="async"/>
  </div>
 </section>
 <CommunitySection lang={lang}/>
 <section className="rpm-hp-custom" id="rpm-custom-home"><CustomProjectPhoto lang={lang}/><div className="rpm-hp-custom-copy"><span className="eyebrow">RPM CUSTOM / CUSTOM FABRICATION</span><h2>{lang==='en'?'CUSTOM SOLUTIONS FOR DEMANDING BUILDS':'INDYWIDUALNE ROZWIĄZANIA DLA WYMAGAJĄCYCH'}</h2><p>{lang==='en'?'We design and fabricate turbo manifolds, exhaust components and custom solutions tailored to your build.':'Projektujemy i wykonujemy kolektory turbo, elementy układów wydechowych i komponenty dopasowane do Twojego projektu.'}</p><div className="rpm-hp-custom-features"><span><Wrench size={18}/> TIG</span><span><Settings2 size={18}/> CUSTOM</span><span><Check size={18}/> PERFORMANCE</span></div><MessengerLink className="primary">{lang==='en'?'Ask on Messenger':'Zapytaj na Messengerze'} <ArrowRight size={16} aria-hidden="true"/></MessengerLink></div></section>
 <section className="rpm-hp-about" aria-labelledby="rpm-about-title">
  <div className="rpm-hp-about-panel">
   <div className="rpm-hp-about-intro">
    <div className="rpm-hp-about-copy">
     <span className="eyebrow">RPM CUSTOM / {lang==='en'?'ABOUT US':'O NAS'}</span>
     <h2 id="rpm-about-title">{lang==='en'?'MORE THAN A PARTS SHOP':'WIĘCEJ NIŻ SKLEP Z CZĘŚCIAMI'}</h2>
     <h3>{lang==='en'?'BUILT FOR YOUR PERFORMANCE PROJECT.':'ZAPLECZE DLA TWOJEGO PROJEKTU PERFORMANCE.'}</h3>
     <p>{lang==='en'?'RPM Custom grew out of workshop practice and hands-on performance projects. We combine our own fabrication of turbo manifolds and exhaust components with a catalogue of performance parts and tools for planning your build.':'RPM Custom powstało z praktyki warsztatowej i własnych projektów performance. Łączymy autorską produkcję kolektorów turbo oraz elementów układów wydechowych z katalogiem części i narzędziami do planowania modyfikacji.'}</p>
     <p>{lang==='en'?'Our approach starts with your goal, engine and budget. From the first modifications to a complete turbo build, we want you to understand what you are choosing and why it makes sense for your project.':'Punktem wyjścia jest Twój cel, silnik i budżet. Od pierwszych modyfikacji po kompleksowy projekt turbo — chcemy, żebyś wiedział, co wybierasz i dlaczego ma to sens w Twoim aucie.'}</p>
     <div className="rpm-hp-about-actions"><a className="primary" href="/#rpm-motolab">{lang==='en'?'EXPLORE MOTOLAB':'POZNAJ MOTOLAB'} <ArrowRight size={17}/></a><a className="outline" href="#rpm-custom-home">{lang==='en'?'CUSTOM SOLUTIONS':'ROZWIĄZANIA CUSTOM'} <ArrowRight size={16}/></a></div>
    </div>
    <div className="rpm-hp-about-accent"><span className="rpm-about-brand-code">RPM / PERFORMANCE DNA</span><img src="/optimized/logo.webp" width={1024} height={350} alt="RPM Custom — Exhaust & Intake Solutions" loading="lazy"/><div className="rpm-about-brand-line" aria-hidden="true"/><strong>BUILD WITHOUT LIMITS.</strong><small>{lang==='en'?'ENGINEERING · FABRICATION · PERFORMANCE':'PROJEKTOWANIE · PRODUKCJA · PERFORMANCE'}</small></div>
   </div>
   <div className="rpm-hp-about-pillars">
    {[
     {Icon:Package,title:lang==='en'?'Performance parts':'Części performance',description:lang==='en'?'Components for street, drift, track day and turbo builds in one catalogue.':'Komponenty do projektów street, drift, track day i turbo w jednym katalogu.'},
     {Icon:Wrench,title:lang==='en'?'Workshop experience':'Doświadczenie warsztatowe',description:lang==='en'?'Hands-on fabrication, TIG welding and custom solutions for demanding builds.':'Praktyka warsztatowa, spawanie TIG i indywidualne rozwiązania dla wymagających projektów.'},
     {Icon:Settings2,title:lang==='en'?'Your build, your goal':'Dobór pod konkretny cel',description:lang==='en'?'Plan modifications around your engine, power target, intended use and budget.':'Planuj modyfikacje z uwzględnieniem silnika, celu mocy, zastosowania i budżetu.'},
     {Icon:Check,title:'MotoLab',description:lang==='en'?'Power Builder, compression ratio calculator, ITB design and engine hardware tools for informed decisions.':'Power Builder, kalkulator stopnia sprężania, kreator ITB i Engine Hardware wspierające świadomy dobór części.'}
    ].map(({Icon,title,description},i)=><article className="rpm-about-pillar" key={i}><div className="rpm-about-pillar-head"><Icon size={23} aria-hidden="true"/><span aria-hidden="true">0{i+1}</span></div><h4>{title}</h4><p>{description}</p></article>)}
   </div>
  </div>
 </section>

 </main>
 );
}
