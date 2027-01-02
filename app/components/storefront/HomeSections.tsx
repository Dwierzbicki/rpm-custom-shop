'use client';
import {PartsFinder,RecentParts} from './RecentParts';
import {ArrowRight,Check,Hexagon,Package,Settings2,Wrench,Scissors,Gauge,Zap} from 'lucide-react';
import {money,isRetiredDemoProductId,type Product} from '../../data';
import {Fragment,useEffect,useState,type ReactNode,type CSSProperties} from 'react';
import {DEFAULT_HOMEPAGE,parseHomepage,type HomepageSettings,type HomepageSectionId} from '../../lib/homepage-settings';
import type {FeaturedItem} from '../../lib/homepage-featured-db';
import {productPath} from '../../lib/product-path';
import {categoryPath,manualCategoryAliases,manualCategoryPath} from '../../category-routing';
import type {CatalogState} from '../../lib/cart-readiness';
import {MOTOLAB_TOOLS} from '../../lib/motolab-tools';
import ProductImage from './ProductImage';
import {isManifoldCategory} from '../../lib/manifold-options';
import ManifoldHero,{type EngineLink} from './ManifoldHero';
import CommunitySection from './CommunitySection';
import BrandCarousel from './BrandCarousel';
import HomeCatCams from './HomeCatCams';
import MessengerLink from './MessengerLink';
import CustomProjectPhoto from './CustomProjectSlider';

type Props={
 engines?:EngineLink[];
 workshopOnly?:boolean;
 configurator?:boolean;
 lang:'pl'|'en';
 products:Product[];
 catalogState:CatalogState;
 translate:(label:string)=>string;
 homepage?:HomepageSettings;
 previewFeatured?:{items:FeaturedItem[]|null};
};

const manifoldCategory=manualCategoryAliases.Kolektory;
function isRpmManifold(product:Product){
 if(isRetiredDemoProductId(product.id)||product.brand.trim().toLowerCase()!=='rpm custom')return false;
 const path=manualCategoryPath(product);
 return manifoldCategory.every((name,index)=>path[index]===name);
}
const toolIcons={power:Wrench,cr:Settings2,itb:Package,hardware:Hexagon,tube:Scissors};

export default function HomeSections({engines,lang,products,translate:t,homepage,previewFeatured,workshopOnly=false,configurator=true}:Props){
 const en=lang==='en';
 const [remote,setRemote]=useState<HomepageSettings|null>(null);
 const settings=homepage??remote??DEFAULT_HOMEPAGE;
 const showFeatured=!workshopOnly&&settings.sections.some(s=>s.id==='featured'&&s.enabled);
 useEffect(()=>{
  if(homepage)return;
  const controller=new AbortController();
  fetch('/api/homepage',{cache:'no-store',signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>{const parsed=parseHomepage(data?.homepage);if(parsed&&!controller.signal.aborted)setRemote(parsed)}).catch(()=>{});
  return()=>controller.abort();
 },[homepage]);
 const manifolds=products.filter(isRpmManifold).slice(0,4);
 const manifoldThumbnail=manifolds[0]?.images?.[0]?.replace(
  /^https:\/\/res\.cloudinary\.com\/if1bnaya\/image\/upload\/(?=v\d+\/)/,
  '$&f_auto,q_auto,c_limit,w_640/'
 );
 const [liveFeatured,setFeatured]=useState<FeaturedItem[]|null>(null);
 const preview=previewFeatured!==undefined;
 const featured=preview?previewFeatured.items:liveFeatured;
 useEffect(()=>{
  if(preview||!showFeatured)return;
  const controller=new AbortController();
  fetch('/api/catalog/featured',{cache:'no-store',signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error('featured');return response.json()})
   .then(data=>{if(!controller.signal.aborted)setFeatured(Array.isArray(data.items)?data.items:[])})
   .catch(()=>{if(!controller.signal.aborted)setFeatured([])});
  return()=>controller.abort();
 },[preview,showFeatured,settings.revision]);

 const media=settings.media;
 const heroStyle={'--rpm-hero-image':'url("'+media.hero.src+'")','--rpm-hero-desktop-position':media.hero.desktopX+'% '+media.hero.desktopY+'%','--rpm-hero-mobile-position':media.hero.mobileX+'% '+media.hero.mobileY+'%'} as CSSProperties;
 const hero=engines?.length&&configurator?<ManifoldHero engines={engines} en={en} sticky={workshopOnly}/>:(
 <section className="drift-hero rpm-hp-hero" aria-labelledby="rpm-home-title">
  <link rel="preload" as="image" href={media.hero.src} fetchPriority="high"/>
  <div className="drift-hero-photo" style={heroStyle} aria-hidden="true"/>
  <div className="drift-hero-shade" aria-hidden="true"/>
  <div className="drift-hero-inner">
   <span className="rpm-home-kicker">PERFORMANCE / FABRICATION / ENGINEERING</span>
   <h1 id="rpm-home-title">{en?settings.hero.titleEn:settings.hero.titlePl}</h1>
   <p>{en?settings.hero.descriptionEn:settings.hero.descriptionPl}</p>
   {configurator&&settings.sections.some(s=>s.id==='manifolds'&&s.enabled)&&<a className="rpm-hero-configure" href={workshopOnly?"/konfigurator":"/konfigurator-kolektora"} style={{display:'inline-flex',alignItems:'center',minHeight:44,padding:'6px 16px',marginTop:12,borderRadius:8,background:'#b3263c',color:'#fff',fontSize:15,fontWeight:700,textDecoration:'none',pointerEvents:'auto'}}>
    {en?'Configure a turbo manifold':'Skonfiguruj kolektor turbo'}
   </a>}
  </div>
 </section>
 );
 const blocks:Record<HomepageSectionId,ReactNode>={
  brands:(
 <BrandCarousel lang={lang}/>
  ),
  categories:(
 <nav className="rpm-home-entry section drift-section" aria-labelledby="rpm-home-category-title">
  <div className="section-heading"><h2 id="rpm-home-category-title">{en?'Shop by category':'Przeglądaj kategorie'}</h2></div>
  <div className="rpm-home-category-links">
   {settings.categories.map(({path,image,...label})=><a key={categoryPath(path)} href={categoryPath(path)}>
    <img src={image==='exhaust'&&path.length===2&&path[1]==='Kolektory wydechowe'?(manifoldThumbnail||'/category-photos/exhaust.webp'):'/category-photos/'+image+'.webp'} alt="" width={356} height={215} loading="lazy" decoding="async" onError={e=>{const fallback='/category-photos/'+image+'.webp';if(!e.currentTarget.src.endsWith(fallback))e.currentTarget.src=fallback}}/>
    <span>{label[lang]}</span><ArrowRight size={18} aria-hidden="true"/>
   </a>)}
  </div>
 </nav>
  ),
  manifolds:(
 <section id="rpm-home-manifolds" className="rpm-home-production section drift-section" aria-labelledby="rpm-home-production-title">
  <div className="rpm-home-production-intro">
   <div><span className="rpm-home-kicker">RPM CUSTOM / MADE TO ORDER</span><h2 id="rpm-home-production-title">{en?'Built by RPM Custom':'Kolektory turbo RPM Custom'}</h2><p>{en?'Designed and fabricated for your engine and project. Choose the turbo flange, wastegate and EGT configuration; we confirm fitment before fabrication.':'Projektujemy i wykonujemy kolektory pod konkretny silnik i projekt. Wybierz flanszę turbo, wastegate i króćce EGT — dopasowanie potwierdzamy przed wykonaniem.'}</p>
    <div className="rpm-home-production-facts"><span><Check size={16} aria-hidden="true"/> {en?'TIG welding':'Spawanie TIG'}</span><span><Check size={16} aria-hidden="true"/> {en?'Made to order':'Na zamówienie'}</span><span><Check size={16} aria-hidden="true"/> {en?'Individual configuration':'Indywidualna konfiguracja'}</span></div>
    {workshopOnly?(configurator&&<a className="primary" href="/konfigurator">{en?'Configure your manifold':'Skonfiguruj kolektor'} <ArrowRight size={17}/></a>):configurator&&<a className="primary" href="/konfigurator-kolektora">{en?'Configure your manifold':'Skonfiguruj kolektor'} <ArrowRight size={17} aria-hidden="true"/></a>}
   </div>
   <figure><img src={media.workshop} onError={e=>{if(!e.currentTarget.src.endsWith('/manifold-workshop.webp'))e.currentTarget.src='/manifold-workshop.webp'}} alt={media.workshop==='/manifold-workshop.webp'?(en?'RPM Custom manifold fabrication workshop':'Warsztat i kolektor RPM Custom'):''} loading="lazy" decoding="async"/><figcaption>{media.workshop==='/manifold-workshop.webp'?(en?'RPM Custom workshop':'Z warsztatu RPM Custom'):'RPM Custom'}</figcaption></figure>
  </div>
  {!workshopOnly&&<>{manifolds.length>0?<div className="rpm-home-own-grid">{manifolds.map(p=>{
   const productUrl=productPath(p.name,p.sku);
   const item=p as Product&{visible?:boolean;stockStatus?:string};
   const configurable=item.visible===true&&item.stockStatus!=='unavailable'&&p.configurable&&isManifoldCategory(p.category)
    &&['rpm-flange','rpm-wg-diameter'].every(id=>p.optionGroups?.some(group=>group.id===id&&group.options.length>0));
   return <article key={p.sku} className="rpm-home-own-card">
    <a className="rpm-home-own-image" href={productUrl} aria-label={p.name}>
     {p.images?.[0]?<ProductImage src={p.images[0]} alt={p.name}/>:<div className="rpm-own-signature">
      <img src="/optimized/logo.webp" alt="" width={1024} height={350}/>
      <strong>{p.sku}</strong><small>{en?'Photo coming soon':'Zdjęcie w przygotowaniu'}</small>
     </div>}
    </a>
    <div><span className="rpm-home-kicker">RPM CUSTOM</span>
     <h3><a href={productUrl}>{p.name}</a></h3>
     {p.price>0&&<p>{en?'Base gross price':'Cena bazowa brutto'} <strong>{money(p.price)}</strong></p>}
     <div className="rpm-own-actions">
      {configurable&&<a href={'/konfigurator-kolektora?produkt='+encodeURIComponent(p.sku)} className="rpm-own-configure" aria-label={(en?'Configure – ':'Skonfiguruj – ')+p.name}>{en?'Configure':'Skonfiguruj'} <ArrowRight size={15} aria-hidden="true"/></a>}
      <a className="rpm-home-own-link" href={productUrl} aria-label={(en?'Details – ':'Szczegóły – ')+p.name}>{en?'Details':'Szczegóły'}</a>
     </div>
    </div>
   </article>;
  })}</div>:<p className="rpm-home-product-status">{en?'Explore available configurations in our manifold configurator.':'Sprawdź dostępne konfiguracje w konfiguratorze kolektorów.'}</p>}
  <a className="rpm-home-all-manifolds" href={categoryPath(manifoldCategory)}>{en?'All manifolds':'Wszystkie kolektory'} <ArrowRight size={16} aria-hidden="true"/></a></>}
 </section>
  ),
  motolab:(
 <section id="rpm-motolab" className="rpm-motolab" aria-labelledby="motolab-title">
  <div className="rpm-motolab-glow" aria-hidden="true"/>
  <div className="rpm-motolab-content">
   <span className="rpm-motolab-kicker">RPM CUSTOM / ENGINEERING</span>
   <h2 id="motolab-title">MotoLab</h2>
   <p>{en?'Plan an engine build, calculate compression or design a part.':'Zaplanuj modyfikacje silnika, oblicz stopień sprężania lub zaprojektuj element.'}</p>
   {workshopOnly?<a className="primary" href="https://m.me/RPMCustomPL">{en?'Ask about MotoLab':'Zapytaj o MotoLab'}</a>:<><p className="rpm-home-lab-access">{en?'Sign in to My RPM to use the tools.':'Zaloguj się do My RPM, aby korzystać z narzędzi.'}</p>
   <div className="rpm-motolab-tools">{MOTOLAB_TOOLS.map(tool=>{
    const Icon=toolIcons[tool.id];
    return <a key={tool.id} href={tool.href} className={tool.id==='power'?'rpm-motolab-primary-tool':undefined}><Icon size={23} aria-hidden="true"/><strong>{tool.name}</strong><small>{tool[lang]}</small><ArrowRight className="rpm-motolab-tool-arrow" size={15} aria-hidden="true"/></a>
   })}</div></>}
  </div>
  <div className="rpm-motolab-photo" aria-hidden="true">
   <img src={media.motolab} onError={e=>{if(!e.currentTarget.src.endsWith('/motolab/engine-bay-motorsport.webp'))e.currentTarget.src='/motolab/engine-bay-motorsport.webp'}} width={1080} height={720} alt="" loading="lazy" decoding="async"/>
  </div>
 </section>
  ),
  featured:(
 <section className="rpm-home-merch section drift-section" aria-labelledby="rpm-home-featured-title">
  <div className="section-heading">
   <h2 id="rpm-home-featured-title">{en?'Featured products':'Polecane produkty'}</h2>
   <a className="text-link" href="/sklep">{en?'View all':'Zobacz wszystkie'} <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
  {featured===null?<p className="rpm-home-product-status" role="status">{en?'Loading products…':'Ładowanie produktów…'}</p>:featured.length>0?
   <div className="products-grid drift-products rpm-home-featured-grid">{featured.map(p=><a key={p.sku} className="product-card" href={productPath(p.name,p.sku)}>
    <div className="product-art"><ProductImage className="product-photo" src={p.image} alt={p.name}/><span className="art-label">{t(p.category)}</span></div>
    <div className="product-info"><small>{p.brand?p.brand+' · ':''}{p.sku}</small><strong>{p.name}</strong><span className="price">{p.configurable?(en?'From ':'Od '):''}{money(Number(p.proposed_gross))} <small>{t('brutto')}</small></span><span className="product-link">{t('Zobacz produkt')} <ArrowRight size={15} aria-hidden="true"/></span></div>
   </a>)}</div>:<p className="rpm-home-product-status">{en?'Browse the catalogue for more products.':'Sprawdź aktualne produkty w katalogu.'}</p>}
 </section>
  ),
  catcams:(
 <HomeCatCams lang={lang}/>
  ),
  custom:(
 <section className="rpm-hp-custom" id="rpm-custom-home"><CustomProjectPhoto lang={lang}/><div className="rpm-hp-custom-copy"><span className="eyebrow">RPM CUSTOM / CUSTOM FABRICATION</span><h2>{lang==='en'?'CUSTOM SOLUTIONS FOR DEMANDING BUILDS':'INDYWIDUALNE ROZWIĄZANIA DLA WYMAGAJĄCYCH'}</h2><p>{lang==='en'?'We design and fabricate turbo manifolds, exhaust components and custom solutions tailored to your build.':'Projektujemy i wykonujemy kolektory turbo, elementy układów wydechowych i komponenty dopasowane do Twojego projektu.'}</p><div className="rpm-hp-custom-features"><span><Wrench size={18}/> TIG</span><span><Settings2 size={18}/> CUSTOM</span><span><Check size={18}/> PERFORMANCE</span></div><MessengerLink className="primary">{lang==='en'?'Ask on Messenger':'Zapytaj na Messengerze'} <ArrowRight size={16} aria-hidden="true"/></MessengerLink></div></section>
  ),
  partners:(
 <section className="rpm-hp-about" id="turbo-familia" aria-labelledby="turbo-familia-title">
  <div className="rpm-hp-about-panel">
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,340px),1fr))',gap:'clamp(22px,4vw,60px)',alignItems:'center'}}>
    <div className="rpm-hp-about-copy">
     <span className="eyebrow">RPM CUSTOM × TURBO FAMILIA CREW</span>
     <h2 id="turbo-familia-title">{en?'TUNING. DYNO. WIRING.':'STROJENIE. HAMOWNIA. ELEKTRONIKA.'}</h2>
     <p>{en?'Discover Turbo Familia Crew: engine tuning, dyno testing and automotive wiring harnesses.':'Poznaj Turbo Familia Crew – ekipę zajmującą się strojeniem silników, pomiarami na hamowni oraz wiązkami elektrycznymi do projektów motoryzacyjnych.'}</p>
     <div className="rpm-hp-about-actions">
      <a className="primary" href="https://www.facebook.com/TurboFamiliaCrew?locale=pl_PL" target="_blank" rel="noopener noreferrer">{en?'CONTACT ON FACEBOOK':'KONTAKT NA FACEBOOKU'} <ArrowRight size={17} aria-hidden="true"/></a>
     </div>
    </div>
    <a href="https://www.facebook.com/TurboFamiliaCrew?locale=pl_PL" target="_blank" rel="noopener noreferrer" aria-label="Turbo Familia Crew – Facebook" style={{display:'block',width:'100%',maxWidth:620,justifySelf:'center',padding:'clamp(8px,2vw,24px)',boxSizing:'border-box',color:'#f4f4f5'}}>
     <svg viewBox="0 0 900 153" role="img" aria-label="Turbo Familia – Boosted Society" style={{display:'block',width:'100%',height:'auto'}} xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" fillRule="evenodd" d="M268,139 270,140 270,148 269,149 267,148 267,140ZM284,130 285,129 303,129 304,130 304,133 302,135 285,135 284,134ZM233,126 235,127 236,130 236,135 235,136 230,135 228,133ZM238,125 239,125 244,131 244,132 240,135 237,134 237,129 236,127ZM231,123 232,124 231,127 228,131 226,132 223,129 222,125 223,124ZM239,122 240,121 247,122 249,124 247,129 245,130ZM234,120 236,120 238,122 236,125 234,125 232,122ZM532,120 533,119 551,119 552,120 552,133 550,135 533,135 532,134ZM459,120 460,119 478,119 479,120 479,133 477,135 460,135 459,134ZM342,120 343,119 361,119 362,120 362,134 361,135 344,135 342,133ZM313,120 314,119 332,119 333,120 333,133 331,135 314,135 313,134ZM284,120 285,119 303,119 304,120 304,124 303,125 285,125 284,124ZM222,118 223,116 225,115 232,121 227,123 223,123 222,122ZM652,115 664,130 664,138 667,138 667,131 668,129 676,120 679,115 676,115 666,127 656,115ZM623,115 623,119 633,119 634,120 634,138 637,138 637,120 638,119 648,119 649,118 648,115ZM594,117 593,120 593,133 595,138 619,138 619,135 598,135 596,133 596,130 597,129 619,129 619,125 597,125 596,124 596,120 597,119 619,119 619,115 597,115ZM588,115 587,116 587,138 590,138 590,116ZM558,118 558,136 560,138 584,138 584,135 562,135 561,134 561,120 562,119 584,119 584,116 583,115 562,115ZM530,116 529,118 529,136 531,138 553,138 555,134 555,120 553,116 551,115 533,115ZM500,117 500,127 503,129 522,129 523,130 523,133 521,135 500,135 500,138 523,138 525,136 525,127 523,125 503,125 502,124 502,121 504,119 525,119 525,115 503,115ZM456,116 456,138 480,138 482,135 482,119 480,116 478,115 457,115ZM428,116 427,118 427,136 429,138 453,138 453,135 431,135 430,134 430,130 431,129 452,129 453,128 452,125 431,125 430,124 430,120 431,119 453,119 453,116 452,115 431,115ZM398,115 398,119 408,119 409,120 409,138 412,138 412,120 413,119 423,119 423,115ZM369,117 368,124 369,127 371,129 390,129 391,130 391,134 390,135 368,135 368,138 392,138 394,136 394,127 392,125 372,125 371,124 371,120 372,119 394,119 394,115 372,115ZM340,117 339,119 339,135 341,138 363,138 365,136 365,118 361,115 343,115ZM310,118 310,136 312,138 334,138 336,135 336,119 334,116 332,115 314,115ZM281,116 281,138 305,138 306,137 307,131 305,127 307,123 307,120 305,116 303,115 282,115ZM245,113 248,118 248,120 247,121 239,120 238,118ZM234,117 235,115 235,110 236,109 239,109 243,112 242,114 236,118ZM231,109 234,110 234,114 232,119 225,113ZM231,108 228,109 222,115 220,123 223,131 227,135 232,137 238,137 243,135 248,130 250,124 250,120 247,113 240,108ZM214,106 222,99 230,96 240,96 241,97 244,97 251,101 257,107 261,115 261,120 262,121 261,129 257,138 258,139 265,139 266,140 266,148 265,149 232,149 221,145 213,137 209,128 209,116ZM211,104 206,114 205,125 206,126 207,133 210,139 218,147 230,152 272,152 272,136 263,136 262,135 265,127 265,117 264,116 264,113 260,105 253,98 248,95 242,93 228,93 220,96ZM3,85 3,86 899,86 899,85ZM254,39 255,38 306,38 307,39 307,52 306,53 255,53 253,51ZM334,13 335,12 386,12 387,13 387,52 386,53 335,53 334,52ZM254,13 255,12 306,12 307,13 307,25 306,26 254,26 253,25ZM173,13 174,12 226,12 227,13 227,32 226,33 174,33 173,32ZM852,9 856,17 858,19 862,28 864,30 868,38 867,39 837,39 836,38 849,13ZM566,9 570,15 575,26 577,28 582,38 581,39 551,39 550,38ZM811,63 811,65 821,65 827,54 829,52 875,52 877,54 881,63 883,65 893,65 889,56 887,54 883,45 881,43 864,10 860,4 854,0 850,0 846,2 843,5 832,26 830,28 825,39 823,41 819,50 817,52 813,61ZM794,0 793,1 793,63 795,65 801,65 803,63 803,2 802,0ZM724,0 723,2 723,53 726,61 728,63 734,65 784,65 785,64 785,57 786,56 785,53 734,53 733,52 733,2 732,0ZM707,0 706,1 706,63 708,65 714,65 716,63 716,2 715,0ZM617,4 615,9 615,63 617,65 623,65 625,63 625,15 626,14 631,22 651,62 653,64 658,65 662,63 681,25 683,23 688,13 689,14 689,64 691,65 697,65 698,64 698,7 697,4 694,1 687,0 680,6 657,52 655,50 633,5 627,0 622,0ZM525,64 525,65 535,65 538,61 541,54 543,52 589,52 591,54 594,61 597,65 607,65 602,54 600,52 595,41 593,39 577,8 572,2 568,0 564,0 560,2 557,5ZM445,7 445,10 444,11 444,63 446,65 452,65 454,63 454,39 455,38 516,38 517,37 517,28 515,26 455,26 454,25 454,13 455,12 516,12 517,11 517,2 516,0 453,0 449,2ZM327,4 324,12 324,53 325,54 325,57 328,62 331,64 334,64 335,65 387,65 392,63 394,61 397,54 397,11 395,5 392,2 388,0 333,0ZM244,1 244,64 246,65 306,65 307,64 310,64 315,59 316,52 317,51 317,43 316,42 316,38 312,32 316,27 317,13 316,12 316,8 312,2 308,0 245,0ZM164,1 164,64 165,65 172,65 173,64 173,46 174,45 226,45 227,46 227,64 228,65 235,65 236,64 236,46 235,43 231,39 235,35 236,32 236,9 235,6 230,1 227,0 165,0ZM84,0 83,2 83,52 84,53 84,57 87,62 90,64 93,64 94,65 146,65 151,63 154,60 156,54 156,1 155,0 148,0 147,1 146,52 145,53 94,53 93,52 93,1 92,0ZM4,0 3,1 3,11 4,12 34,12 35,13 35,64 36,65 43,65 44,64 44,13 45,12 75,12 76,11 76,2 75,0Z"/></svg>
    </a>
   </div>
   <div className="rpm-hp-about-pillars" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,220px),1fr))',marginTop:28}}>
    {[
     {id:'tuning',Icon:Settings2,title:en?'Engine tuning':'Strojenie silników',description:en?'Engine management calibration tailored to your setup.':'Kalibracja sterownika silnika dopasowana do konfiguracji projektu.'},
     {id:'dyno',Icon:Gauge,title:en?'Dyno testing':'Hamownia',description:en?'Power and torque measurement and performance verification.':'Pomiar mocy i momentu obrotowego oraz weryfikacja osiągów.'},
     {id:'wiring',Icon:Zap,title:en?'Wiring harnesses':'Wiązki elektryczne',description:en?'Automotive wiring for engine and ECU projects.':'Wiązki elektryczne do projektów silnikowych i sterowników ECU.'}
    ].map(({id,Icon,title,description})=><article className="rpm-about-pillar" key={id}><div className="rpm-about-pillar-head"><Icon size={23} aria-hidden="true"/></div><h3>{title}</h3><p>{description}</p></article>)}
   </div>
  </div>
 </section>
  ),
  community:(
 <CommunitySection lang={lang}/>
  )
 };
 return <main className="drift-home rpm-hp-v2">{hero}{settings.sections.filter(section=>section.enabled).map(section=><Fragment key={section.id}>{blocks[section.id]}{!workshopOnly&&section.id==='motolab'&&<><PartsFinder en={en}/><RecentParts en={en}/></>}</Fragment>)}</main>;
}
