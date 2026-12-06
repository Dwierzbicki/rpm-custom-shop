import {createHash} from 'node:crypto';
import type {ProductOptionGroup} from '../data';
import {getCatalog} from '../lib/catalog-db';
import {isRpmManifold,manifoldFamilies,manifoldParam,manifoldConfiguratorPath,manifoldOptionQuery,manifoldSelection} from '../lib/manifold-configurator';
import {manifoldPreset} from '../lib/manifold-options';
import {describeConfiguration,automaticWastegate,supportsInternalWastegate} from '../lib/product-configuration';
import {productPath} from '../lib/product-path';
import {socialOrigin} from '../lib/social-metadata';
import {styles} from './styles';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const copyScript=`const form=document.querySelector('form');const flange=form.elements.flansza;const wg=form.elements.wg;const internal=wg?.querySelector('[value="internal"]');if(flange&&internal){flange.addEventListener('change',()=>{internal.disabled=flange.selectedOptions[0]?.dataset.iwg!=='1';if(internal.disabled&&wg.value==='internal')wg.value='';});}form.addEventListener('change',()=>{document.getElementById('form-status').textContent='Zmieniono opcje. Przelicz konfigurację, aby zaktualizować cenę i link.';});document.querySelector('[data-copy]').addEventListener('click',async()=>{const link=document.getElementById('share-link');const status=document.getElementById('copy-status');try{await navigator.clipboard.writeText(link.value);status.textContent='Skopiowano link.'}catch{link.focus();link.select();status.textContent='Zaznaczono link. Skopiuj go z pola.'}});
const galleryPhoto=document.getElementById('workshop-image');
const galleryCaption=document.getElementById('workshop-caption');
const photoButtons=document.querySelectorAll('[data-workshop-photo]');
for(const button of photoButtons){
 button.addEventListener('click',()=>{
  galleryPhoto.src=button.dataset.workshopPhoto;
  galleryPhoto.alt=button.dataset.photoAlt;
  galleryCaption.textContent=button.dataset.photoCaption;
  photoButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 });
}`;
const copyHash=createHash('sha256').update(copyScript).digest('base64');
const workshopPhoto='/manifold-workshop.webp';
const workshopSocialPhoto=socialOrigin+'/manifold-workshop-social.jpg';
const workshopPhotoAlt='Kolektor turbo 6 w 1 do BMW E36';
const workshopGallery=[
 {photo:workshopPhoto,thumb:'/manifold-workshop-thumb.webp',alt:workshopPhotoAlt,caption:'Zdjęcie poglądowe kolektora 6 w 1 do BMW E36'},
 {photo:'/manifold-workshop-upper.webp',thumb:'/manifold-workshop-upper-thumb.webp',alt:'Kolektor turbo z okrągłą flanszą',caption:'Zdjęcie poglądowe'},
 {photo:'/manifold-workshop-lower.webp',thumb:'/manifold-workshop-lower-thumb.webp',alt:'Kolektor turbo z prostokątną flanszą',caption:'Zdjęcie poglądowe'},
];

function cataloguePhoto(images:string[]|undefined){
 return images?.find(value=>{
  try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='res.cloudinary.com'&&!u.username&&!u.password}
  catch{return false}
 });
}

export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 const requestedFamily=manifoldFamilies.find(family=>family.id===query.get('rodzina'))??manifoldFamilies[0];
 const products=await getCatalog('published-manifolds').catch(()=>[]);
 const published=products.filter(product=>product.visible===true&&product.configurable&&isRpmManifold(product.brand,product.category)
  &&product.optionGroups?.some(group=>group.id==='rpm-flange')&&product.optionGroups.some(group=>group.id==='rpm-wg-diameter'));
 const explicitProduct=published.find(product=>product.sku===query.get('produkt'));
 const product=explicitProduct??(!query.has('produkt')?published.find(item=>item.sku===requestedFamily.sku):undefined);
 const family=manifoldFamilies.find(item=>item.sku===product?.sku)??requestedFamily;
 const productLabel=product?.name||family.label;
 const groups=product?.optionGroups?.filter(group=>group.id!=='rpm-wastegate')??manifoldPreset(family.id);
 const {options,allowedGroups,invalid}=manifoldSelection(groups,query);
 const selected=manifoldOptionQuery(options);
 const shareQuery=new URLSearchParams({rodzina:family.id,...(explicitProduct?{produkt:explicitProduct.sku}:{}),...Object.fromEntries(selected)});
 const shareUrl=new URL(manifoldConfiguratorPath+'?'+shareQuery,socialOrigin).href;
 const descriptor=product?describeConfiguration(product,{chosenOptions:options,engine:'',flange:'',wg:'',egt:false,qty:1}):null;
 const canOrder=!!product&&!!descriptor?.canAdd&&!invalid&&['order','available'].includes(product.stockStatus)&&Number.isFinite(descriptor.unitPrice)&&descriptor.unitPrice>0;
 const orderLink=canOrder&&product?productPath(product.name,product.sku)+'?'+selected:'';
 const missing=allowedGroups.filter(group=>group.required&&!options[group.id]).length;
 const visibleGroups=allowedGroups;
 const details=visibleGroups.flatMap(group=>{
  const option=group.options.find(item=>item.id===options[group.id]);
  return option?[{label:group.name,value:option.label}]:[];
 });
 const wastegate=automaticWastegate(options['rpm-flange'],options['rpm-wg-diameter']);
 if(wastegate&&options['rpm-wg-diameter'])details.push({label:'Wyjścia wastegate',value:wastegate});
 const title='Kolektor turbo '+(details.length?details.slice(0,3).map(item=>item.value).join(' · '):product?.engine||family.label)+' | RPM Custom';
 const description='Skonfiguruj ręcznie wykonany kolektor turbo RPM Custom. Dopasuj flanszę, wastegate i opcje do swojego projektu.';
 const photo=cataloguePhoto(product?.images);
 const money=(price:number)=>Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(price);
 const selectField=(group:ProductOptionGroup)=>{
  const field=escape(manifoldParam(group.id));
  const allOptions=groups.find(item=>item.id===group.id)?.options??group.options;
  return `<label>${escape(group.name)}<select name="${field}"><option value="">${group.required?'Wybierz':'Bez dodatkowej opcji'}</option>${allOptions.map(option=>{
   const disabled=!group.options.some(item=>item.id===option.id);
   const internal=group.id==='rpm-flange'&&supportsInternalWastegate(option.id);
   return `<option value="${escape(option.id)}"${options[group.id]===option.id?' selected':''}${disabled?' disabled':''}${internal?' data-iwg="1"':''}>${escape(option.label)}${product&&option.price!==0?' ('+escape(money(option.price))+')':''}</option>`;
  }).join('')}</select></label>`;
 };
 const sections=[
  {label:'Silnik i nadwozie',ids:['rpm-engine','rpm-chassis']},
  {label:'Turbo i wastegate',ids:['rpm-flange','rpm-wg-diameter']},
  {label:'Wyposażenie i wykończenie',ids:['rpm-egt','rpm-thermal-insulation']},
 ];
 const otherOptions=visibleGroups.filter(group=>!sections.some(section=>section.ids.includes(group.id)));
 const fieldsets=[...sections.map(section=>({
  label:section.label,
  groups:visibleGroups.filter(group=>section.ids.includes(group.id)),
 })),{label:'Pozostałe opcje',groups:otherOptions}].filter(section=>section.groups.length);
 const extraProducts=published.filter(item=>!manifoldFamilies.some(known=>known.sku===item.sku));
 const status=canOrder?'Cena brutto za skonfigurowany kolektor':product&&missing>0?'Wybierz pozostałe opcje, aby sprawdzić cenę.':'Potwierdź wariant i cenę z RPM Custom.';
 const html=`<!doctype html>
<html lang="pl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
<link rel="canonical" href="${socialOrigin+manifoldConfiguratorPath}">
<meta property="og:type" content="website"><meta property="og:locale" content="pl_PL"><meta property="og:site_name" content="RPM Custom">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(shareUrl)}">
<meta property="og:image" content="${escape(photo??workshopSocialPhoto)}"><meta property="og:image:alt" content="${escape(photo?productLabel:workshopPhotoAlt)}">
<meta name="twitter:card" content="summary_large_image"><style>${styles}</style></head>
<body><header><nav aria-label="Nawigacja"><a class="brand" href="/">RPM <span>CUSTOM</span></a><a class="nav-link" href="/power-guides">Power Builder</a></nav></header>
<main><section class="hero" aria-labelledby="page-title"><div class="hero-copy"><span class="eyebrow">RPM Custom · ręczne wykonanie</span>
<h1 id="page-title">Konfigurator kolektora turbo</h1><p>Dopasuj kolektor do silnika, nadwozia i wybranej turbiny.</p>
<a class="button primary" href="#setup-title">Dobierz kolektor</a></div>
<div class="workshop-gallery"><figure><img id="workshop-image" src="${workshopPhoto}" alt="${workshopPhotoAlt}" width="1200" height="800" fetchpriority="high">
<figcaption id="workshop-caption" aria-live="polite">${workshopGallery[0].caption}</figcaption></figure>
<div class="workshop-thumbs" role="group" aria-label="Zdjęcia poglądowe kolektorów">${workshopGallery.map(({photo,thumb,alt,caption},index)=>
 `<button type="button" aria-pressed="${index===0}" aria-label="Pokaż zdjęcie ${index+1}: ${escape(alt)}" data-workshop-photo="${photo}" data-photo-alt="${escape(alt)}" data-photo-caption="${escape(caption)}"><img src="${thumb}" alt="" width="180" height="120"></button>`
).join('')}</div></div></section>
<div class="workspace"><section class="panel setup" aria-labelledby="setup-title"><div class="panel-heading"><h2 id="setup-title">Skonfiguruj kolektor</h2>
<p class="section-copy">Wybierz rodzinę kolektora i opcje montażowe.</p></div>
<div class="tabs" aria-label="Rodzina kolektora">${manifoldFamilies.map(item=>`<a href="?rodzina=${item.id}#setup-title"${item.id===family.id&&!explicitProduct?' aria-current="true"':''}>${item.label}</a>`).join('')}
${extraProducts.map(item=>`<a href="?produkt=${encodeURIComponent(item.sku)}#setup-title"${item.sku===explicitProduct?.sku?' aria-current="true"':''}>${escape(item.name)}</a>`).join('')}</div>
<form class="setup-form" method="get" action="${manifoldConfiguratorPath}#wycena">
<input type="hidden" name="rodzina" value="${family.id}">${explicitProduct?`<input type="hidden" name="produkt" value="${escape(explicitProduct.sku)}">`:''}
<div class="fieldsets">${fieldsets.map(section=>`<fieldset class="fieldset"><legend>${section.label}</legend><div class="fields">${section.groups.map(selectField).join('')}</div></fieldset>`).join('')}</div>
<div class="form-action"><button class="primary" type="submit">Przelicz konfigurację</button><p class="hint" id="form-status" role="status"></p></div></form>
<p class="hint">Przed wykonaniem potwierdzamy położenie turbosprężarki, miejsce w nadwoziu i mocowanie wastegate.</p></section>
<aside class="results" aria-label="Wycena i udostępnianie">
<section class="panel summary" id="wycena" aria-labelledby="summary-title"><div class="panel-heading"><p class="eyebrow">Twoja konfiguracja</p><h2 id="summary-title">${escape(productLabel)}</h2></div>
<div class="price-block"><p class="price">${canOrder?escape(money(descriptor!.unitPrice)):product&&missing>0?'Do uzupełnienia':'Wycena indywidualna'}</p><p class="note">${status}</p></div>
${details.length?`<dl>${details.map(({label,value})=>`<div class="line"><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`:'<p class="hint">Wybierz opcje, aby zobaczyć podsumowanie.</p>'}
${invalid?'<p class="message" role="status">Część opcji zmieniła się lub nie pasuje do wybranej flanszy. Sprawdź formularz i przelicz konfigurację.</p>':''}
${!product&&query.has('produkt')?'<p class="message">Wybrany wariant jest chwilowo niedostępny w konfiguratorze.</p>':''}
<div class="actions">${orderLink?`<a class="button primary" href="${escape(orderLink)}">Przejdź do produktu i koszyka</a>`:''}
<a class="button" href="https://m.me/RPMCustomPL" target="_blank" rel="noopener noreferrer">Zapytaj na Messengerze</a></div>
</section>
<section class="panel share" aria-labelledby="share-title"><h2 id="share-title">Udostępnij konfigurację</h2>
<p class="hint">Skopiuj link i wklej go w komentarzu na Facebooku lub wiadomości na Messengerze.</p>
<label for="share-link">Link do konfiguracji<input id="share-link" value="${escape(shareUrl)}" readonly></label>
<div class="actions"><button type="button" data-copy>Kopiuj link</button>
<a class="button" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener noreferrer">Udostępnij na Facebooku</a></div>
<p id="copy-status" class="hint" role="status"></p></section></aside></div>
</main><footer>RPM Custom · <a href="/">rpmcustom.pl</a></footer><script>${copyScript}</script></body></html>`;
 return new Response(html,{headers:{
  'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, follow',
  'Content-Security-Policy':`default-src 'none'; script-src 'sha256-${copyHash}'; style-src 'unsafe-inline'; img-src 'self' https://res.cloudinary.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
 }});
}
