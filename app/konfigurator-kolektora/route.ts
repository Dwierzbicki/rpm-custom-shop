import {createHash} from 'node:crypto';
import type {ProductOptionGroup} from '../data';
import {getCatalog} from '../lib/catalog-db';
import {isRpmManifold,manifoldFamilies,manifoldParam,manifoldConfiguratorPath,manifoldOptionQuery,manifoldSelection} from '../lib/manifold-configurator';
import {manifoldPreset} from '../lib/manifold-options';
import {describeConfiguration,automaticWastegate,supportsInternalWastegate,configuredCartLine} from '../lib/product-configuration';
import {productPath} from '../lib/product-path';
import {socialOrigin} from '../lib/social-metadata';
import {styles} from './styles';
import {categoryPath} from '../category-routing';
import {DEFAULT_COMMUNITY} from '../lib/community-settings';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));

const footerStyles=".rpm-store-footer{background:#101216;color:#e9ebf0;border-top:2px solid #de1738;margin-top:0}\n.rpm-footer-inner{max-width:1320px;margin:0 auto;padding:48px 24px 0}\n.rpm-footer-grid{display:grid;grid-template-columns:minmax(0,1.35fr) repeat(3,minmax(0,1fr)) minmax(0,1.1fr);gap:30px;align-items:start}\n.rpm-footer-grid> *{min-width:0}\n.rpm-footer-brand img{display:block;width:150px;max-width:100%;height:auto;margin-bottom:16px}\n.rpm-store-footer h2{font-size:15px;line-height:1.4;letter-spacing:0;font-weight:800;color:#fff;margin:0 0 14px}\n.rpm-store-footer p{font-size:13px;color:#adb3bf;line-height:1.65;margin:0 0 12px}\n.rpm-store-footer ul{list-style:none;padding:0;margin:0}\n.rpm-store-footer a{color:#c8cdd6;text-decoration:none;font-size:13px;line-height:1.5;overflow-wrap:anywhere}\n.rpm-store-footer a:hover{color:#ff627c;text-decoration:underline;text-underline-offset:3px}\n.rpm-store-footer a:focus-visible{outline:2px solid #ff627c;outline-offset:3px;border-radius:2px}\n.rpm-store-footer li>a{display:flex;align-items:center;min-height:32px;padding:5px 0}\n.rpm-footer-contact>a,.rpm-footer-social{display:flex;align-items:center;gap:8px;min-height:38px}\n.rpm-footer-contact svg,.rpm-footer-social svg{flex-shrink:0;color:#ff4865}\n.rpm-footer-bottom{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #30343b;margin-top:35px;padding:20px 0;color:#a0a7b4;font-size:11px;line-height:1.6}\n.rpm-footer-bottom a{font-size:12px}\n@media(max-width:1100px){.rpm-footer-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:26px}.rpm-footer-brand{grid-column:span 2}}\n@media(max-width:700px){.rpm-footer-inner{padding:32px 18px 0}.rpm-footer-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 16px}.rpm-footer-brand,.rpm-footer-contact{grid-column:1/-1}.rpm-footer-bottom{align-items:flex-start;flex-direction:column;margin-top:24px}.rpm-store-footer li>a,.rpm-footer-contact>a,.rpm-footer-social{min-height:44px}.rpm-info-page section{scroll-margin-top:230px}}\n@media(max-width:340px){.rpm-footer-grid{grid-template-columns:minmax(0,1fr)}}\n@media(pointer:coarse){.rpm-store-footer li>a,.rpm-footer-contact>a,.rpm-footer-social{min-height:44px}}\n\n.rpm-store-footer{max-width:none;padding:0;margin-top:clamp(28px,5vw,64px)}\n.rpm-store-footer .rpm-footer-contact a,.rpm-store-footer .rpm-footer-social{display:flex}\n.rpm-store-footer svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.rpm-store-footer svg.footer-arrow{width:14px;height:14px}\n@media print{.rpm-store-footer{display:none!important}}\n";
const footerIcon=(name:'facebook'|'message'|'mail'|'arrow')=>{
 const paths={facebook:'<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',message:'<path d="M21 11.5a9 9 0 0 1-9 9 9 9 0 0 1-3.8-.8L3 21l1.3-5.2A9 9 0 1 1 21 11.5z"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',arrow:'<path d="M7 17 17 7M7 7h10v10"/>'};
 return '<svg class="'+(name==='arrow'?'footer-arrow':'')+'" viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>';
};
function storefrontFooter(){
 const links=(title:string,items:string[][])=>'<nav aria-label="'+escape(title)+'"><h2>'+escape(title)+'</h2><ul>'+items.map(([label,href])=>'<li><a href="'+escape(href)+'">'+escape(label)+'</a></li>').join('')+'</ul></nav>';
 return '<footer class="rpm-store-footer"><div class="rpm-footer-inner"><div class="rpm-footer-grid">'+
 '<section class="rpm-footer-brand"><a href="/" aria-label="RPM Custom"><img src="/optimized/logo.webp" width="1024" height="350" loading="lazy" alt="RPM Custom"></a><p>Części performance, motorsport i indywidualne rozwiązania dla Twojego projektu.</p><a class="rpm-footer-social" href="'+escape(DEFAULT_COMMUNITY.groupUrl)+'" target="_blank" rel="noopener noreferrer">'+footerIcon('facebook')+'Społeczność na Facebooku'+footerIcon('arrow')+'</a></section>'+
 links('Sklep',[...['Układ dolotowy','Układ chłodzenia','Układ paliwowy','Układ wydechowy','Silnik i turbo','Elektronika'].map(name=>[name,categoryPath([name])]),['Cały katalog','/sklep']])+
 links('Obsługa klienta',[['Jak zamawiać','/informacje#zamowienia'],['Dostawa i płatności','/informacje#dostawa'],['Zwroty i reklamacje','/informacje#zwroty'],['Moje konto','/account'],['Koszyk','/koszyk']])+
 links('RPM Custom',[['Produkcja i projekty custom','/#rpm-custom-home'],['Cat Cams','/catcams'],['MotoLab','/motolab'],['Kalkulator CR','/cr-calculator'],['Twój garaż','/garage'],['Pomoc drogowa','/autopomoc']])+
 '<section class="rpm-footer-contact"><h2>Kontakt</h2><p>Masz pytanie o części lub projekt? Napisz do nas.</p><a href="https://m.me/RPMCustomPL" target="_blank" rel="noopener noreferrer">'+footerIcon('message')+'Napisz na Messengerze</a><a href="mailto:info@rpmcustom.pl">'+footerIcon('mail')+'info@rpmcustom.pl</a><a href="/informacje#kontakt">Informacje kontaktowe'+footerIcon('arrow')+'</a></section>'+
 '</div><div class="rpm-footer-bottom"><span>© '+new Date().getFullYear()+' RPM Custom. Wszelkie prawa zastrzeżone.</span><a href="/informacje">Informacje dla klientów</a><span>PERFORMANCE · TIG · MOTORSPORT</span></div></div></footer>';
}

const pageScript=`const form=document.querySelector('.setup-form');
const internal=form.querySelector('input[name="wg"][value="internal"]');
const requiredGroups=[...form.querySelectorAll('[data-required]')];
const progress=document.getElementById('choice-progress'),progressBar=document.getElementById('configuration-progress');
const addButtons=[...document.querySelectorAll('[data-cart-add]')];
const prices=[...document.querySelectorAll('[data-quote-price]')];
const notes=[...document.querySelectorAll('[data-quote-note]')];
const status=document.getElementById('form-status');
const detailList=document.getElementById('quote-details');
const currency=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'});
let timer,controller,revision=0,latest=null,busy=false;
const egtEditor=document.getElementById('egt-editor'),egtPositions=document.getElementById('egt-positions'),egtAdd=document.getElementById('egt-add'),egtCount=document.getElementById('egt-count');
const egtDialog=document.getElementById('egt-edit-dialog'),egtPlace=document.getElementById('egt-place'),egtQty=document.getElementById('egt-qty'),egtType=document.getElementById('egt-type'),egtWire=document.getElementById('egt-wire'),egtError=document.getElementById('egt-edit-error'),egtRemove=document.getElementById('egt-remove');
const requestDialog=document.getElementById('egt-request-dialog'),requestText=document.getElementById('egt-request-text'),copyStatus=document.getElementById('egt-copy-status');
let egtRows=egtEditor?JSON.parse(egtEditor.dataset.rows||'[]'):[],egtEditing=-1;
const egtCustom=()=>!!form.querySelector('input[name="egt"][value="custom"]:checked');
const egtUsed=(place,exclude=-1)=>egtRows.reduce((n,row,i)=>n+(i!==exclude&&row.place===place?row.qty:0),0);
const egtCollectorLimit=()=>['t3-twin','t4-twin'].includes(form.querySelector('input[name="flansza"]:checked')?.value)?2:1;
const egtFree=(place,exclude=-1)=>(place==='runner'?6:egtCollectorLimit())-egtUsed(place,exclude);
const egtLabel=row=>row.qty+' × '+(row.place==='runner'?'Runner':'Zbiorczy')+' · '+(row.type==='none'?'Same króćce':row.type==='straight'?'Termopara prosta · 2 m':'Termopara kątowa · 2 m');
const egtValid=()=>egtRows.length>0&&egtUsed('runner')<=6&&egtUsed('collector')<=egtCollectorLimit();
const params=()=>{const p=new URLSearchParams(new FormData(form));if(egtCustom()&&egtRows.length)p.set('egt-positions',JSON.stringify(egtRows));return p};
function renderEgt(){
 if(!egtEditor)return;
 const active=egtCustom();egtEditor.hidden=!active;egtPositions.replaceChildren();
 if(!active)return;
 for(const [i,row] of egtRows.entries()){
  const button=document.createElement('button');button.type='button';button.className='egt-position';
  const icon=document.createElement('span');icon.className='egt-position-icon';icon.textContent='EGT';
  const label=document.createElement('span');label.className='egt-position-label';label.textContent=egtLabel(row);
  const edit=document.createElement('span');edit.textContent='›';edit.setAttribute('aria-hidden','true');
  button.append(icon,label,edit);button.addEventListener('click',()=>editEgt(i));egtPositions.append(button);
 }
 egtAdd.disabled=egtFree('runner')<=0&&egtFree('collector')<=0;
 const limit=egtCollectorLimit(),collectors=egtUsed('collector');
 egtCount.textContent='Runnery: '+egtUsed('runner')+'/6 · Zbiorcze: '+collectors+'/'+limit+(limit===2?' · Twin Scroll: po jednym na każdy kanał':'')+(collectors>limit?' · Zmniejsz liczbę zbiorczych do 1.':'');
 egtCount.classList.toggle('egt-limit-error',collectors>limit);
}
function syncEgtDialog(preferred=1){
 for(const option of egtPlace.options)option.disabled=egtFree(option.value,egtEditing)<=0;
 if(egtPlace.selectedOptions[0]?.disabled)egtPlace.value=egtFree('runner',egtEditing)>0?'runner':'collector';
 const max=egtFree(egtPlace.value,egtEditing);egtQty.replaceChildren();
 for(let n=1;n<=max;n++){const option=document.createElement('option');option.value=String(n);option.textContent=String(n);egtQty.append(option)}
 egtQty.value=String(Math.max(1,Math.min(preferred,max)));egtWire.hidden=egtType.value==='none';egtError.textContent='';
 document.getElementById('egt-save').disabled=max<1;
}
function editEgt(index){
 egtEditing=index;const row=egtRows[index];
 egtPlace.value=row?.place||(egtFree('runner')>0?'runner':'collector');egtType.value=row?.type||'none';
 egtRemove.hidden=index<0;syncEgtDialog(row?.qty||1);egtDialog.showModal();
}
egtAdd?.addEventListener('click',()=>editEgt(-1));
egtPlace.addEventListener('change',()=>syncEgtDialog(Number(egtQty.value)||1));
egtType.addEventListener('change',()=>{egtWire.hidden=egtType.value==='none'});
document.getElementById('egt-save').addEventListener('click',()=>{
 const qty=Number(egtQty.value),place=egtPlace.value,type=egtType.value;
 if(!['runner','collector'].includes(place)||!['none','straight','angle'].includes(type)||!Number.isInteger(qty)||qty<1||qty>egtFree(place,egtEditing)){egtError.textContent='Sprawdź dostępną liczbę miejsc.';return}
 const row={place,qty,type};if(egtEditing<0)egtRows.push(row);else egtRows[egtEditing]=row;
 egtDialog.close();renderEgt();update(0);
});
egtRemove.addEventListener('click',()=>{if(egtEditing>=0)egtRows.splice(egtEditing,1);egtDialog.close();renderEgt();update(0)});
for(const dialog of [egtDialog,requestDialog]){
 dialog.querySelector('.egt-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
}
document.getElementById('egt-copy').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(requestText.value);copyStatus.textContent='Skopiowano specyfikację.'}catch{requestText.focus();requestText.select();copyStatus.textContent='Zaznaczono tekst. Skopiuj go ręcznie.'}
});
function openEgtRequest(q){
 requestText.value=['RPM Custom — prośba o wycenę kolektora',...q.details.map(item=>item.label+': '+item.value),location.origin+location.pathname+'?'+params()].join('\\n');
 copyStatus.textContent='';requestDialog.showModal();
}
function syncWg(){
 const flange=form.querySelector('input[name="flansza"]:checked');
 if(internal){internal.disabled=flange?.dataset.iwg!=='1';if(internal.disabled)internal.checked=false}
 const output=document.getElementById('wg-live'),wg=form.querySelector('input[name="wg"]:checked:not(:disabled)');
 const flangeNotice=document.getElementById('flange-wg-notice'),diameterNotice=document.getElementById('diameter-wg-notice');
 const two=flange?.dataset.wgCount==='2',allowsInternal=flange?.dataset.iwg==='1';
 const message=allowsInternal?'Przy zewnętrznym WG kolektor ma 2 wyjścia. Wybierasz jedną średnicę dla obu. Wewnętrzny WG oznacza brak wyjść.':'Kolektor ma 2 wyjścia na wastegate (WG). Wybierasz jedną średnicę dla obu wyjść.';
 if(flangeNotice){flangeNotice.hidden=!two;flangeNotice.textContent=two?message:''}
 if(diameterNotice){diameterNotice.hidden=!two;diameterNotice.textContent=two?message:''}
 if(output){output.textContent=!flange?'Najpierw wybierz flanszę.':!wg?(two?'':'Wybierz średnicę WG.'):wg.value==='internal'?'0 wyjść WG · wewnętrzny wastegate':(two?'2 × ':'1 × ')+wg.closest('label').querySelector('.choice-tile>span').textContent+' · zewnętrzny WG'}
}
const steps=[...form.querySelectorAll('.choice-group')];
 const stage=document.getElementById('wizard-stage'),back=document.getElementById('wizard-back'),next=document.getElementById('wizard-next'),counter=document.getElementById('wizard-counter'),familyPage=document.getElementById('wizard-family'),finish=document.getElementById('wizard-finish');
 const phone=window.matchMedia('(max-width:767px)');
 const phoneBar=document.querySelector('.mobile-quote'),phoneNext=document.getElementById('phone-next'),phoneCart=phoneBar.querySelector('[data-cart-add]'),phoneBack=document.getElementById('phone-back'),phoneReview=document.getElementById('phone-review'),reviewDialog=document.getElementById('phone-review-dialog'),reviewRows=document.getElementById('phone-review-rows'),phoneProgress=document.getElementById('phone-progress'),phoneCounter=document.getElementById('phone-counter'),phoneContent=document.querySelector('.setup');
 let pendingFamily=null;
 const answered=group=>!!group?.querySelector('input:checked:not(:disabled)')&&(!group.querySelector('input[name="egt"][value="custom"]:checked')||egtValid());
 let current=form.hidden?-1:steps.findIndex(group=>!answered(group));
 if(!form.hidden&&current===-1)current=steps.length;
 function syncSteps(){
  const first=steps.findIndex(group=>!answered(group));
  const limit=first<0?steps.length:first;
  if(current>=0)current=Math.min(current,limit);
  familyPage.hidden=current!==-1;
  for(const [i,group] of steps.entries()){
   group.hidden=i!==current;
   group.closest('.fieldset').hidden=i!==current;
   if(i>limit)group.querySelectorAll('input:checked').forEach(input=>{if(input.name==='egt'&&input.value==='custom')return;input.checked=false});
  }
  finish.hidden=current!==steps.length||form.hidden;
  stage.hidden=current===-1;
  back.hidden=current===-1;
  next.hidden=current===-1||current===steps.length;
  next.disabled=current<0||current>=steps.length||!answered(steps[current]);
  counter.textContent=current===-1&&form.hidden?'Krok 1 · Rodzina silnika':'Krok '+(current+2)+' z '+(steps.length+2);
  if(progress)progress.textContent=counter.textContent;
  if(progressBar){progressBar.max=steps.length+2;progressBar.value=current+2}
  renderEgt();syncPhone();
 }
 function syncPhone(){
  if(!phone.matches){phoneBar.hidden=form.hidden;phoneCart.hidden=false;phoneNext.hidden=true;return}
  phoneBar.hidden=false;
  const complete=current===steps.length&&!form.hidden;
  phoneCart.hidden=!complete;
  phoneCart.disabled=busy||!(latest?.canOrder||latest?.customReady)||steps.some(group=>!answered(group));
  phoneNext.hidden=complete;
  phoneNext.disabled=complete||current===-1&&!pendingFamily||current>=0&&!complete&&!answered(steps[current]);
  phoneNext.textContent=current===steps.length-1&&current>=0?'Podsumowanie →':'Dalej →';
  phoneBack.disabled=current===-1;
  phoneReview.disabled=form.hidden;
  const total=form.hidden?8:steps.length+2;
  const displayedStep=complete?total:current+2;
  phoneCounter.textContent='Krok '+displayedStep+' / '+total+(complete?' · 100%':'');
  phoneProgress.max=total;
  phoneProgress.value=displayedStep;
  phoneProgress.setAttribute('aria-valuetext',complete?'Podsumowanie — 100%':'Krok '+displayedStep+' z '+total);
  document.body.classList.toggle('phone-review-step',complete);
  document.body.classList.toggle('phone-family-step',current===-1);
  const showPrice=displayedStep>=4;
  document.body.classList.toggle('phone-hide-price',!showPrice);

 }
 phone.addEventListener('change',()=>syncPhone());
 phoneNext.addEventListener('click',()=>{
  if(current===-1){if(!pendingFamily)return;if(pendingFamily.getAttribute('aria-current')==='true'){moveStep(0);return}location.assign(pendingFamily.href);return}
  if(current<steps.length&&answered(steps[current]))moveStep(current+1);
 });
 phoneBack.addEventListener('click',()=>moveStep(current-1));
 phoneReview.addEventListener('click',()=>{
  reviewRows.replaceChildren();
  const familyRow=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd');
  familyRow.className='line';label.textContent='Platforma';value.textContent=familyPage.querySelector('a[aria-current="true"]')?.textContent||'—';familyRow.append(label,value);reviewRows.append(familyRow);
  for(const group of steps){const selected=group.querySelector('input:checked:not(:disabled)');if(!selected)continue;const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');row.className='line';dt.textContent=group.querySelector('legend').textContent;dd.textContent=selected.name==='egt'&&selected.value==='custom'?egtRows.map(egtLabel).join('; '):selected.closest('label').querySelector('.choice-tile>span')?.textContent||selected.value;row.append(dt,dd);reviewRows.append(row)}
  reviewDialog.showModal();
 });
 reviewDialog.querySelector('button').addEventListener('click',()=>reviewDialog.close());
 reviewDialog.addEventListener('click',event=>{if(event.target===reviewDialog)reviewDialog.close()});

 function moveStep(target){
  if(target<-1||target>steps.length)return;
  const scrollY=window.scrollY;
  const active=document.activeElement;
  if(active instanceof HTMLElement&&active.closest('.setup'))active.blur();
  current=target;syncSteps();
  if(phone.matches)phoneContent.scrollTop=0;
  window.scrollTo({top:scrollY,behavior:'instant'});
  const panel=current===-1?familyPage:current===steps.length?finish:steps[current];
  if(panel&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&panel.animate)panel.animate([{opacity:0,transform:'translateX(12px)'},{opacity:1,transform:'translateX(0)'}],{duration:180,easing:'ease-out'});
 }
 back.addEventListener('click',()=>moveStep(current-1));
 next.addEventListener('click',()=>{if(current>=0&&current<steps.length&&answered(steps[current]))moveStep(current+1)});
 finish.querySelector('button').addEventListener('click',()=>moveStep(0));
 familyPage.querySelectorAll('a').forEach(link=>link.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  if(phone.matches){e.preventDefault();pendingFamily=link;familyPage.querySelectorAll('a').forEach(item=>{item.classList.toggle('phone-selected',item===link);item.setAttribute('aria-pressed',String(item===link))});syncPhone();return}
  if(link.getAttribute('aria-current')==='true'){e.preventDefault();moveStep(0);return}
  try{sessionStorage.setItem('rpm-manifold-scroll',String(window.scrollY))}catch{}
 }));
 try{
  const saved=sessionStorage.getItem('rpm-manifold-scroll');
  if(saved!==null){sessionStorage.removeItem('rpm-manifold-scroll');const top=Number(saved);if(Number.isFinite(top))window.addEventListener('load',()=>window.scrollTo({top,behavior:'instant'}),{once:true})}
 }catch{}
 function pending(){latest=null;addButtons.forEach(b=>b.disabled=true);notes.forEach(n=>n.textContent='Aktualizuję wycenę…');syncPhone()}
function apply(q){
 latest=q;prices.forEach(p=>p.textContent=q.price===null?'Wycena indywidualna':currency.format(q.price));notes.forEach(n=>n.textContent=q.status);
 detailList.replaceChildren();const review=document.getElementById('mobile-review');review.replaceChildren();
 for(const item of q.details){const row=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd');row.className='line';label.textContent=item.label;value.textContent=item.value;row.append(label,value);detailList.append(row);review.append(row.cloneNode(true))}

 addButtons.forEach(b=>{b.disabled=!(q.canOrder||q.customReady)||steps.some(group=>!answered(group));b.textContent=q.customEgt?'Zapytaj o wycenę':'Dodaj do koszyka'});
 document.getElementById('quote-invalid').hidden=!q.invalid;status.textContent='';syncPhone();
}
async function requestQuote(signal){const p=params();p.set('format','quote');const response=await fetch(location.pathname+'?'+p,{cache:'no-store',signal});if(!response.ok)throw Error('Nie udało się przeliczyć. Spróbuj ponownie.');return response.json()}
function update(delay=180){
 syncWg();syncSteps();syncWg();
 clearTimeout(timer);controller?.abort();const id=++revision;pending();
 timer=setTimeout(async()=>{controller=new AbortController();try{const q=await requestQuote(controller.signal);if(id!==revision)return;apply(q);history.replaceState(null,'',location.pathname+'?'+params())}catch(e){if(id!==revision||e.name==='AbortError')return;prices.forEach(p=>p.textContent='—');notes.forEach(n=>n.textContent='Wycena chwilowo niedostępna');status.textContent='Nie udało się przeliczyć. Zmień opcję lub odśwież stronę.'}},delay)
}
form.addEventListener('change',event=>{const group=event.target.closest('.choice-group');const index=steps.indexOf(group);if(index>=0){syncWg();if(!phone.matches&&answered(group)&&index===current&&!(event.target.name==='egt'&&event.target.value==='custom'))moveStep(index+1)}update()});
form.addEventListener('submit',e=>{e.preventDefault();update(0)});
async function addCart(){
 if(busy||steps.some(group=>!answered(group)))return;
 if(latest?.customReady){openEgtRequest(latest);return}
 if(!latest?.canOrder)return;busy=true;const original=latest,version=revision;addButtons.forEach(b=>{b.disabled=true;b.textContent='Sprawdzam…'});
 try{
  const fresh=await requestQuote();if(version!==revision)return;
  if(!fresh.canOrder||!fresh.line||fresh.line.key!==original.line?.key||fresh.price!==original.price){apply(fresh);status.textContent='Konfiguracja lub cena zmieniła się. Sprawdź i potwierdź ponownie.';notes.forEach(n=>n.textContent=status.textContent);return}
  const raw=JSON.parse(localStorage.getItem('rpm-cart')??'[]');if(!Array.isArray(raw))throw Error('Nie udało się odczytać koszyka.');
  const lines=raw.filter(l=>l&&(l.fmicSku||!(Number.isInteger(l.productId)&&l.productId>=1&&l.productId<=30)));
  const line=fresh.line,current=lines.find(l=>l.key===line.key);
  if(current&&(!Number.isSafeInteger(current.qty)||current.qty<1||current.qty>=50))throw Error('Maksymalnie 50 sztuk na pozycję.');
  if(!current&&lines.length>=30)throw Error('Koszyk może zawierać maksymalnie 30 pozycji.');
  localStorage.setItem('rpm-cart',JSON.stringify(current?lines.map(l=>l.key===line.key?{...line,qty:current.qty+1}:l):[...lines,line]));
  window.dispatchEvent(new Event('rpm-cart-change'));location.assign('/koszyk');
 }catch(e){status.textContent=e.message||'Nie udało się dodać do koszyka.';document.getElementById('cart-status').textContent=status.textContent;notes.forEach(n=>n.textContent=status.textContent)}
 finally{busy=false;if(version===revision&&latest?.canOrder)addButtons.forEach(b=>{b.disabled=steps.some(group=>!answered(group));b.textContent='Dodaj do koszyka'});syncPhone()}
}
addButtons.forEach(b=>{b.hidden=false;b.addEventListener('click',addCart)});
document.querySelector('.mobile-quote').hidden=form.hidden;syncPhone();
const gallerySheet=document.getElementById('phone-gallery-sheet'),galleryToggle=document.getElementById('phone-gallery-toggle');
 galleryToggle.addEventListener('click',()=>{if(!gallerySheet.open){gallerySheet.showModal();galleryToggle.setAttribute('aria-expanded','true')}});
 gallerySheet.querySelector('.phone-gallery-close').addEventListener('click',()=>gallerySheet.close());
 gallerySheet.addEventListener('click',event=>{if(event.target===gallerySheet)gallerySheet.close()});
 gallerySheet.addEventListener('close',()=>{galleryToggle.setAttribute('aria-expanded','false');if(phone.matches)galleryToggle.focus({preventScroll:true})});
 phone.addEventListener('change',()=>{if(!phone.matches&&gallerySheet.open)gallerySheet.close()});
 const lightbox=document.getElementById('gallery-lightbox'),preview=document.getElementById('gallery-preview');
 let galleryTrigger=null;
 for(const link of document.querySelectorAll('[data-gallery-open]')){
  link.addEventListener('click',event=>{
   if(!lightbox||typeof lightbox.showModal!=='function')return;
   event.preventDefault();
   galleryTrigger=link;
   preview.src=link.href;
   preview.alt=link.querySelector('img')?.alt||'Zdjęcie kolektora';
   lightbox.showModal();
  });
 }
 lightbox?.querySelector('.gallery-close')?.addEventListener('click',()=>lightbox.close());
 lightbox?.addEventListener('click',event=>{if(event.target===lightbox)lightbox.close()});
 lightbox?.addEventListener('close',()=>{preview.removeAttribute('src');galleryTrigger?.focus({preventScroll:true});galleryTrigger=null});
 const results=document.querySelector('.results'),summary=document.querySelector('.summary'),workspace=document.querySelector('.workspace'),mobileQuote=document.querySelector('.mobile-quote');
 let layoutFrame=0;
 const setLayoutVar=(el,key,value)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)};
 function fitGallery(){
  if(!results||!summary||!workspace)return;
  const desktop=window.matchMedia('(min-width:1025px)').matches;
  const mobileHeight=mobileQuote?.getBoundingClientRect().height||0;
  setLayoutVar(document.documentElement,'--mobile-quote-height',Math.ceil(mobileHeight)+'px');
  if(!desktop){results.style.removeProperty('--gallery-height');results.style.removeProperty('--results-top');return}
  const viewport=document.documentElement.clientHeight;
  const gallery=results.querySelector('.workshop-gallery'),mosaic=gallery?.querySelector('.workshop-mosaic');
  const overhead=gallery&&mosaic?gallery.offsetHeight-mosaic.offsetHeight:60;
  const start=Math.max(16,document.querySelector('main').getBoundingClientRect().top+window.scrollY);
  const available=viewport-16-Math.min(start,viewport*.25);
  const height=Math.max(64,Math.min(340,Math.floor(available-summary.offsetHeight-12-overhead)));
  setLayoutVar(results,'--gallery-height',height+'px');
  // A taller sidebar sticks at its bottom edge, not its top: all controls and photos
  // stay reachable without nested scroll containers or a sticky/static layout switch.
  const top=Math.min(16,viewport-results.offsetHeight-16);
  setLayoutVar(results,'--results-top',top+'px');
 }
 function scheduleLayout(){if(layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;fitGallery()})}
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(scheduleLayout);[summary,results,mobileQuote].filter(Boolean).forEach(el=>observer.observe(el))}
 window.addEventListener('resize',scheduleLayout);window.visualViewport?.addEventListener('resize',scheduleLayout);fitGallery();
 syncWg();syncSteps();if(!form.hidden&&document.getElementById('quote-invalid').hidden)update(0);`;
const scriptHash=createHash('sha256').update(pageScript).digest('base64');
const workshopPhoto='/manifold-workshop.webp';
const workshopSocialPhoto=socialOrigin+'/manifold-workshop-social.jpg';
const workshopPhotoAlt='Kolektor turbo 6 w 1 do BMW E36';
const workshopGallery=[
 {photo:workshopPhoto,thumb:'/manifold-workshop-thumb.webp',alt:workshopPhotoAlt},
 {photo:'/manifold-workshop-upper.webp',thumb:'/manifold-workshop-upper-thumb.webp',alt:'Kolektor turbo z okrągłą flanszą'},
 {photo:'/manifold-workshop-lower.webp',thumb:'/manifold-workshop-lower-thumb.webp',alt:'Kolektor turbo z prostokątną flanszą'},
];

function cataloguePhoto(images:string[]|undefined){
 return images?.find(value=>{
  try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='res.cloudinary.com'&&!u.username&&!u.password}
  catch{return false}
 });
}

type EgtPosition={place:'runner'|'collector';qty:number;type:'none'|'straight'|'angle'};
function parseEgtPositions(raw:string|null,collectorLimit:number):EgtPosition[]|null{
 if(!raw||raw.length>1800)return null;
 try{
  const rows:unknown=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length<1||rows.length>6+collectorLimit)return null;
  let runners=0,collectors=0;
  const normalized:EgtPosition[]=[];
  for(const row of rows){
   if(!row||!['runner','collector'].includes(row.place)||!['none','straight','angle'].includes(row.type)||!Number.isInteger(row.qty)||row.qty<1||row.qty>6)return null;
   if(row.place==='runner')runners+=row.qty;else collectors+=row.qty;
   normalized.push({place:row.place,qty:row.qty,type:row.type});
  }
  return runners<=6&&collectors<=collectorLimit?normalized:null;
 }catch{return null}
}
function egtPositionLabel(row:EgtPosition){
 return row.qty+' × '+(row.place==='runner'?'runner':'zbiorczy')+' · '+(row.type==='none'?'same króćce':row.type==='straight'?'termopara prosta, 2 m':'termopara kątowa, 2 m');
}
export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 const selectedFamily=manifoldFamilies.find(family=>family.id===query.get('rodzina'));
 const requestedFamily=selectedFamily??manifoldFamilies[0];
 let catalogError=false;
 const products=await getCatalog('published-manifolds').catch(()=>{catalogError=true;return []});
 if(catalogError&&query.get('format')==='quote')return Response.json({error:'Wycena chwilowo niedostępna'},{status:503,headers:{'Cache-Control':'private, no-store'}});
 const published=products.filter(product=>product.visible===true&&product.configurable&&isRpmManifold(product.brand,product.category)
  &&product.optionGroups?.some(group=>group.id==='rpm-flange')&&product.optionGroups.some(group=>group.id==='rpm-wg-diameter'));
 const explicitProduct=published.find(product=>product.sku===query.get('produkt'));
 const familyChosen=!!(selectedFamily||explicitProduct);
 const product=explicitProduct??(selectedFamily&&!query.has('produkt')?published.find(item=>item.sku===selectedFamily.sku):undefined);
 const family=manifoldFamilies.find(item=>item.sku===product?.sku)??requestedFamily;
 const productLabel=familyChosen?(product?.name||family.label):'Wybierz rodzinę silnika';
 const groups=product?.optionGroups?.filter(group=>group.id!=='rpm-wastegate')??manifoldPreset(family.id);
 const customSupported=!!product&&manifoldFamilies.some(item=>item.sku===product.sku)&&groups.some(group=>group.id==='rpm-egt');
 const customRequested=query.getAll('egt').includes('custom')||query.has('egt-positions');
 const customEgt=customSupported&&query.getAll('egt').length===1&&query.get('egt')==='custom';
 const flangeId=query.getAll('flansza').length===1?query.get('flansza'):null;
 const collectorLimit=flangeId==='t3-twin'||flangeId==='t4-twin'?2:1;
 const egtRows=customEgt&&query.getAll('egt-positions').length===1?parseEgtPositions(query.get('egt-positions'),collectorLimit):null;
 // Preserve otherwise valid positions after changing TS to SS, so the customer can correct them.
 const editableEgtRows=egtRows??(customEgt&&query.getAll('egt-positions').length===1?parseEgtPositions(query.get('egt-positions'),2):null);
 const selectionQuery=new URLSearchParams(query);
 if(customEgt)selectionQuery.delete('egt');
 const {options,allowedGroups,invalid:selectionInvalid}=manifoldSelection(groups,selectionQuery);
 const invalid=selectionInvalid||(customRequested&&(!customEgt||!egtRows));
 const selected=manifoldOptionQuery(options);
 if(customEgt){selected.set('egt','custom');if(egtRows)selected.set('egt-positions',JSON.stringify(egtRows))}
 const shareQuery=new URLSearchParams({rodzina:family.id,...(explicitProduct?{produkt:explicitProduct.sku}:{}),...Object.fromEntries(selected)});
 const shareUrl=new URL(manifoldConfiguratorPath+'?'+shareQuery,socialOrigin).href;
 const descriptor=product?describeConfiguration(product,{chosenOptions:options,engine:'',flange:'',wg:'',egt:false,qty:1}):null;
 const canOrder=!customRequested&&!!product&&!!descriptor?.canAdd&&!invalid&&['order','available'].includes(product.stockStatus)&&Number.isFinite(descriptor.unitPrice)&&descriptor.unitPrice>0;
 const orderLink=canOrder&&product?productPath(product.name,product.sku)+'?'+selected:'';
 const requiredGroups=familyChosen?allowedGroups.filter(group=>group.required):[];
 const missing=requiredGroups.filter(group=>group.id==='rpm-egt'&&customEgt?!egtRows:!options[group.id]).length;
 const customReady=customEgt&&!!egtRows&&!invalid&&missing===0&&!!product&&['order','available'].includes(product.stockStatus);
 const visibleGroups=familyChosen?allowedGroups:[];
 const details=visibleGroups.flatMap(group=>{
  const option=group.options.find(item=>item.id===options[group.id]);
  return option?[{label:group.name,value:option.label}]:[];
 });
 if(customEgt&&egtRows)for(const row of egtRows)details.push({label:'EGT',value:egtPositionLabel(row)});
 const wastegate=automaticWastegate(options['rpm-flange'],options['rpm-wg-diameter']);
 if(wastegate&&options['rpm-wg-diameter'])details.push({label:'Wyjścia wastegate',value:wastegate});
 const title='Kolektor turbo '+(details.length?details.slice(0,3).map(item=>item.value).join(' · '):product?.engine||family.label)+' | RPM Custom';
 const description='Skonfiguruj ręcznie wykonany kolektor turbo RPM Custom. Dopasuj flanszę, wastegate i opcje do swojego projektu.';
 const photo=cataloguePhoto(product?.images);
 const money=(price:number)=>Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(price);
 const choiceGroup=(group:ProductOptionGroup)=>{
  const field=escape(manifoldParam(group.id));
  const isWastegate=group.id==='rpm-wg-diameter';
  const isCustomEgt=group.id==='rpm-egt'&&customSupported;
  const gridClass=isWastegate?' choices-wastegate':group.id==='rpm-flange'?' choices-flange':'';
  const allOptions=groups.find(item=>item.id===group.id)?.options??group.options;
  const choices=group.required||allOptions.some(option=>option.id==='none'&&option.price===0)?allOptions:[{id:'',label:'Bez dodatku',price:0},...allOptions];
  return `<fieldset class="choice-group"${group.required?' data-required':''}>
<legend>${escape(group.name)}${group.required?'':' <span>Opcjonalnie</span>'}</legend>
${isWastegate?'<p class="wg-count-notice" id="diameter-wg-notice" role="status" hidden></p>':''}
<div class="choices${gridClass}">${choices.map(option=>{
   const disabled=option.id!==''&&!group.options.some(item=>item.id===option.id);
   const internal=group.id==='rpm-flange'&&supportsInternalWastegate(option.id);
   const wgCount=group.id==='rpm-flange'?(automaticWastegate(option.id)==='2× WG'?2:1):null;
   return `<label class="choice${isWastegate&&option.id==='internal'?' choice-full':''}"><input type="radio" name="${field}" value="${escape(option.id)}"${(option.id!==''?options[group.id]===option.id:query.has(manifoldParam(group.id))&&query.get(manifoldParam(group.id))==='')?' checked':''}${disabled?' disabled':''}${internal?' data-iwg="1"':''}${wgCount!==null?` data-wg-count="${wgCount}"`:''}>
<span class="choice-tile"><span>${escape(option.label)}</span>${product&&option.price!==0?`<small>${option.price>0?'+':''}${escape(money(option.price))}</small>`:''}</span></label>`;
  }).join('')}${isCustomEgt?`<label class="choice egt-custom-choice"><input type="radio" name="egt" value="custom"${customEgt?' checked':''}><span class="choice-tile"><span>Konfiguracja indywidualna EGT</span><small>Dowolne rozmieszczenie · wycena indywidualna</small></span></label>`:''}</div>${isCustomEgt?`<div id="egt-editor" data-rows="${escape(JSON.stringify(editableEgtRows??[]))}" hidden><p class="egt-editor-note">Dodaj króćce i termopary według własnego projektu.</p><div id="egt-positions"></div><button type="button" class="button" id="egt-add">+ Dodaj pozycję EGT</button><p id="egt-count" aria-live="polite"></p><p class="egt-editor-note">Cenę potwierdzimy indywidualnie. Standardowe pakiety nadal można zamówić bezpośrednio.</p></div>`:''}${group.id==='rpm-flange'?'<p class="wg-count-notice" id="flange-wg-notice" role="status" hidden></p>':''}${tips[group.id]?`<p class="option-tip">${escape(tips[group.id])}</p>`:''}${isWastegate?'<p class="wg-live" id="wg-live" aria-live="polite"></p>':''}</fieldset>`;
 };
 const tips:Record<string,string>={'rpm-flange':'Dobierz flanszę do obudowy turbiny. Twin Scroll rozdziela kanały spalin; zgodność z turbosprężarką jest niezbędna.','rpm-wg-diameter':'Typ mocowania i wymagana średnica WG zależą od konkretnego projektu.','rpm-egt':'Króćce EGT umożliwiają pomiar temperatury spalin. Sprawdź zakres wybranego pakietu.','rpm-thermal-insulation':'Izolacja termiczna ogranicza oddawanie ciepła do komory silnika.'};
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
 const price=!customRequested&&product&&descriptor&&['order','available'].includes(product.stockStatus)&&Number.isFinite(descriptor.unitPrice)&&descriptor.unitPrice>0?descriptor.unitPrice:null;
 const status=customEgt?'EGT — wycena indywidualna':!familyChosen||canOrder||price!==null&&missing>0?'':'Potwierdź wariant i cenę z RPM Custom.';
 if(query.get('format')==='quote'){
  const line=canOrder&&product?configuredCartLine(product,{chosenOptions:options,engine:'',flange:'',wg:'',egt:false,qty:1}):null;
  return Response.json({price,status,details,invalid,canOrder,orderLink,line,customEgt,customReady},{headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
 }
 const html=`<!doctype html>
<html lang="pl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
<link rel="canonical" href="${socialOrigin+manifoldConfiguratorPath}">
<meta property="og:type" content="website"><meta property="og:locale" content="pl_PL"><meta property="og:site_name" content="RPM Custom">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(shareUrl)}">
<meta property="og:image" content="${escape(photo??workshopSocialPhoto)}"><meta property="og:image:alt" content="${escape(photo?productLabel:workshopPhotoAlt)}">
<meta name="twitter:card" content="summary_large_image"><style>${styles}\n${footerStyles}\n.form-status:empty{display:none}
@media screen and (min-width:1025px){.results.results-too-tall{position:static}.results{overflow:visible;max-height:none}}
@media screen and (max-width:1024px){body:has(.mobile-quote:not([hidden])){padding-bottom:var(--mobile-quote-height,105px)}html:has(.mobile-quote:not([hidden])){scroll-padding-bottom:calc(var(--mobile-quote-height,105px) + 12px)}}
#setup-title,#wycena,#galeria{scroll-margin-top:12px}

/* Performance Builder: flat layout, single page scroll, native controls. */
@media screen {
:root{--surface:#17191d;--field:#101114;--edge:#303238;--muted:#a9adb6;--accent:#ed2548;--red:#d41134;font-family:Inter,Arial,system-ui,sans-serif}
body{background:var(--field)}
header{background:#121317}
main{max-width:1320px;padding-top:clamp(24px,4vw,48px)}
.intro{margin-bottom:clamp(24px,3vw,40px)}
.intro h1{font-size:clamp(1.85rem,3.8vw,3.25rem);letter-spacing:-.045em;line-height:1.12;margin-top:8px}
.intro-copy{font-size:.94rem;margin-top:10px}
.workspace{gap:clamp(24px,4vw,56px);grid-template-columns:minmax(0,1.65fr) minmax(0,1fr)}
.setup{padding:0;border:0;border-radius:0;background:transparent;gap:22px}
.setup .panel-heading{gap:13px}
.setup-heading h2{font-size:1.2rem}
.choice-progress{background:transparent;border:0;padding:0;color:var(--muted);font-size:.76rem}
.configuration-progress{width:100%;height:4px;appearance:none;border:0;border-radius:8px;background:#303238;color:var(--accent);overflow:hidden}
.configuration-progress::-webkit-progress-bar{background:#303238;border-radius:8px}
.configuration-progress::-webkit-progress-value{background:var(--accent);border-radius:8px;transition:width .2s ease}
.configuration-progress::-moz-progress-bar{background:var(--accent);border-radius:8px}
.step-label{margin-top:12px;color:var(--muted);font-size:.74rem;letter-spacing:.1em}
.family-tabs a{min-height:54px;background:#1a1c20;border-color:#34363d;font-size:.95rem;text-align:center}
.tabs a[aria-current]{background:#2c1b22;border-color:var(--accent)}
.setup-form,.fieldsets{gap:26px}
.fieldset{border:0;border-top:1px solid var(--edge);border-radius:0;background:transparent;padding:16px 0 0}
.fieldset>legend{font-size:1.05rem;padding:0 12px 0 0;color:#f5f5f7;letter-spacing:-.02em}
.step-number{color:var(--muted);margin-right:8px;font-size:.72rem}
.fields{gap:21px}
.choice-group legend{font-size:.83rem;color:#c9ccd3;margin-bottom:9px}
.choices{gap:8px}
.choice-tile{background:#1b1d22;border:1px solid #383b42;border-radius:8px;min-height:50px;padding:10px 29px 10px 12px;font-size:.85rem;font-weight:600;transition:background .15s,border-color .15s}
.choice input:checked+.choice-tile{background:#2b1a21;border-color:var(--accent)}
.choice input:checked+.choice-tile::after,.choices-wastegate .choice:not(.choice-full) input:checked+.choice-tile::after{border-color:var(--accent);background:var(--accent);box-shadow:inset 0 0 0 2px #2b1a21}
.option-tip{color:#999da7;font-size:.78rem}
.wg-live{background:transparent;color:var(--muted);padding:4px 10px}
.results{grid-template-columns:minmax(0,1fr);gap:0;overflow:visible}
.summary{background:#191b20;border:1px solid #34363c;border-radius:14px;padding:clamp(16px,2.4vw,26px);gap:14px}
.summary h2{font-size:clamp(1.12rem,1.6vw,1.45rem)}
.summary .eyebrow{color:var(--muted)}
.summary .price-block{background:transparent;border:0;border-top:1px solid var(--edge);border-bottom:1px solid var(--edge);border-radius:0;padding:14px 0;gap:6px;grid-row:auto}
.price-label{font-size:.76rem;color:var(--muted)}
.summary .price{font-size:clamp(1.7rem,2.8vw,2.4rem)}
#quote-details{display:block}
#quote-details .line{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:8px;padding:7px 0;border-top:0;font-size:.81rem;line-height:1.35}
#quote-details dd{text-align:right}
.summary .build-info{background:transparent;border:0;border-top:1px solid var(--edge);border-radius:0;padding:12px 0 0;font-size:.79rem;gap:4px}
.summary .actions{gap:8px;grid-template-columns:minmax(0,1fr)}
.summary .actions>button,.summary .actions>.button{min-height:44px;font-size:.85rem;border-radius:8px}
.summary .actions>[data-order-link]{min-height:44px;background:transparent;border-color:#484b53}
.summary .actions>.button:not([data-order-link]){background:transparent}
.workshop-gallery{margin-top:clamp(36px,6vw,72px);border:0;border-top:1px solid var(--edge);border-radius:0;background:transparent;padding:24px 0 0;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px 20px;align-items:start}
.workshop-gallery h2{grid-column:1/-1;padding:0 0 8px;font-size:1.25rem}
#workshop-image{height:auto;max-height:420px;aspect-ratio:3/2;object-fit:contain;background:#191b20;border-radius:10px}
.workshop-gallery figcaption{padding:8px 0;font-size:.75rem}
.workshop-thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:none;gap:8px;height:auto;padding:0}
.workshop-thumbs button{width:100%;height:auto;min-height:44px;padding:3px}
.workshop-thumbs img{width:100%;height:auto;max-height:none;aspect-ratio:3/2;object-fit:cover}
}
@media screen and (min-width:1025px){.results{position:sticky;top:16px;max-height:none}.results.results-too-tall{position:static}}
@media screen and (max-width:1024px){.workspace{grid-template-columns:minmax(0,1fr);gap:28px}.results{position:static}.summary{max-width:none}.mobile-quote{background:#191b20f7}.workshop-gallery{grid-template-columns:minmax(0,1fr)}.workshop-thumbs{max-width:360px}.summary .price{font-size:2rem}}
@media screen and (max-width:480px){main{padding-top:24px}.intro{margin-bottom:24px}.setup{gap:18px}.fieldsets{gap:22px}.fields{gap:18px}.choice-tile{font-size:.8rem;min-height:48px}.family-tabs a{min-height:48px}.summary{padding:16px}.workshop-gallery{margin-top:36px}}
@media(prefers-reduced-motion:reduce){.configuration-progress::-webkit-progress-value,.choice-tile{transition:none}}
/* Keep quote and workshop photographs in one sticky column. */
@media screen{
 .results{gap:14px}
 .results .workshop-gallery{margin:0;padding:14px;border:1px solid var(--edge);border-radius:14px;background:var(--surface);grid-template-columns:minmax(0,1fr);gap:8px}
 .results .workshop-gallery h2{padding:0 0 2px;font-size:.95rem}
 .results .workshop-thumbs{max-width:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
 .results .workshop-thumbs button{min-height:44px}
 .results .workshop-thumbs img{max-height:56px;object-fit:cover}
 .results .workshop-gallery figcaption{padding:4px 0 0;font-size:.7rem}
}
@media screen and (min-width:1025px){
 .results .workshop-gallery{grid-template-columns:minmax(0,1fr) 64px;gap:6px 10px;padding:10px}
 .results #workshop-image{height:var(--gallery-height,150px);max-height:none;aspect-ratio:auto}
 .results .workshop-thumbs{grid-template-columns:minmax(0,1fr);grid-template-rows:repeat(3,minmax(0,1fr));height:var(--gallery-height,150px);gap:4px}
 .results .workshop-thumbs button{min-height:0;height:100%;padding:2px;overflow:hidden}
 .results .workshop-thumbs img{height:100%;max-height:none;aspect-ratio:auto;object-fit:cover}
}
@media screen{
 .fieldset .step-state{font-size:.68rem;font-weight:600;letter-spacing:0;color:var(--muted);margin-left:8px;white-space:nowrap}
 .fieldset.is-complete .step-state{color:#a7c8b0}
 .fieldset.is-locked{padding-top:8px}
 .fieldset.is-locked>legend{color:var(--muted)}
 .step-locked{font-size:.8rem;color:var(--muted);padding:4px 0 0}
 .fieldset .fields[hidden],.step-locked[hidden]{display:none!important}
 .fieldset>legend{max-width:100%;overflow-wrap:anywhere}
}
/* Workshop mosaic: three actual photographs, no thumbnail rail. */
@media screen{
 .results .workshop-gallery{grid-template-columns:minmax(0,1fr);gap:8px;padding:12px}
 .workshop-mosaic{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0}
 .mosaic-photo{display:block;position:relative;min-width:0;min-height:0;overflow:hidden;border-radius:7px;background:#202124}
 .mosaic-photo img{display:block;width:100%;height:100%;object-fit:contain}
 .mosaic-main{grid-column:1/-1;aspect-ratio:16/9}
 .mosaic-photo:not(.mosaic-main){aspect-ratio:16/10}
 .mosaic-photo:hover{outline:1px solid var(--accent)}
 .gallery-caption{color:var(--muted);font-size:.7rem;line-height:1.3}
}
@media screen and (min-width:1025px){
 .workshop-mosaic{height:var(--gallery-height,240px);grid-template-rows:minmax(0,1.65fr) minmax(0,1fr)}
 .mosaic-photo,.mosaic-main,.mosaic-photo:not(.mosaic-main){aspect-ratio:auto}
}
@media screen{[data-quote-note]:empty{display:none}.summary .build-info{border-top:0;padding-top:0}}
/* Native modal photo preview; stays on the configurator. */
.gallery-lightbox{position:fixed;inset:0;margin:auto;padding:0;border:0;background:transparent;color:inherit;width:min(1100px,calc(100% - 32px));max-width:calc(100% - 32px);max-height:calc(100dvh - 32px);overflow:auto}
.gallery-lightbox::backdrop{background:rgba(5,7,10,.88);backdrop-filter:blur(8px)}
html:has(.gallery-lightbox[open]){overflow:hidden}
.gallery-lightbox-panel{position:relative;display:grid;gap:12px;padding:12px;background:#191b20;border:1px solid var(--edge);border-radius:14px}
.gallery-lightbox-panel img{display:block;width:100%;height:auto;max-height:calc(100dvh - 120px);object-fit:contain;background:#101114;border-radius:9px}
.gallery-lightbox-panel p{padding:0 4px;color:var(--muted);font-size:.82rem}
.gallery-close{position:absolute;top:20px;right:20px;z-index:1;width:44px;height:44px;padding:0;border:1px solid #ffffff44;border-radius:50%;background:#101114e8;color:#fff;font-size:28px;line-height:1;cursor:pointer}
.mosaic-photo{cursor:zoom-in}
@media(max-width:600px){.gallery-lightbox{width:calc(100% - 20px);max-width:calc(100% - 20px)}.gallery-lightbox-panel{padding:8px}.gallery-close{top:14px;right:14px}}
/* Compact purchase summary: configuration, production details, total and actions. */
@media screen{
 .summary{padding:clamp(16px,2vw,24px);gap:14px;background:#191b20;border-color:#34363c;border-radius:14px}
 .summary .panel-heading{gap:4px;padding-bottom:12px;border-bottom:1px solid var(--edge)}
 .summary .eyebrow{font-size:.68rem;letter-spacing:.1em;color:var(--muted)}
 .summary h2{font-size:clamp(1.2rem,1.8vw,1.55rem);line-height:1.2}
 .summary-subtitle{color:var(--muted);font-size:.78rem}
 .summary #quote-details:not(:empty){display:grid;gap:0;padding-bottom:10px;border-bottom:1px solid var(--edge)}
 .summary #quote-details .line{padding:5px 0;font-size:.81rem}
 .summary .build-info{display:grid;gap:7px;padding:0;border:0;background:transparent}
 .build-item{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:10px;align-items:baseline;font-size:.78rem;line-height:1.35}
 .build-label{color:var(--muted)}
 .build-item strong{text-align:right;font-weight:600;overflow-wrap:anywhere}
 .summary .price-block{border:0;border-top:1px solid var(--edge);padding:12px 0 0;background:transparent;border-radius:0;gap:4px}
 .summary .price-label{font-size:.73rem;color:var(--muted)}
 .summary .price{font-size:clamp(1.8rem,2.7vw,2.45rem);letter-spacing:-.045em}
 .summary .actions{gap:7px}
 .summary .actions>button,.summary .actions>.button{min-height:44px}
 .summary .actions>a[href*="m.me"]{border:0;background:transparent;color:var(--muted);font-weight:500;min-height:32px;font-size:.8rem}
 .summary .actions>a[href*="m.me"]:hover{color:var(--text);text-decoration:underline}
}
@media screen{.fieldset[hidden],.choice-group[hidden]{display:none!important}.fieldset .fields{gap:20px}}

/* Shared customer-facing chrome dimensions, independent of page content. */
@media screen{
 .rpm-header-v2.rpm-header-product-first .rpm-header-main,.rpm-config-header .store-header{box-sizing:border-box;width:100%;max-width:1800px;margin-inline:auto;min-height:82px;padding:10px 24px;align-items:center}
 .rpm-header-v2.rpm-header-product-first .rpm-header-logo .brand-logo,.rpm-config-header .brand img{width:170px;height:58px;max-height:58px;object-fit:contain;object-position:left center;display:block}
 .rpm-header-v2.rpm-header-product-first .rpm-header-logo{flex-basis:174px}
 .rpm-store-footer{box-sizing:border-box;width:100%;max-width:none;padding:0;margin-inline:0;margin-top:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5}
 .rpm-store-footer .rpm-footer-inner{width:100%;max-width:1800px;margin-inline:auto;padding:48px 24px 0}
}
@media screen and (min-width:801px) and (max-width:1100px){
 .rpm-header-v2.rpm-header-product-first .rpm-header-logo .brand-logo,.rpm-config-header .brand img{width:135px;height:46px;max-height:46px}
 .rpm-header-v2.rpm-header-product-first .rpm-header-logo{flex-basis:135px}
}
@media screen and (max-width:800px){
 .rpm-header-v2.rpm-header-product-first .rpm-header-main,.rpm-config-header .store-header{min-height:60px;padding:7px 12px 9px}
 .rpm-header-v2.rpm-header-product-first .rpm-header-logo .brand-logo,.rpm-config-header .brand img{width:clamp(88px,19vw,122px);height:42px;max-height:42px}
}
@media screen and (max-width:700px){.rpm-store-footer .rpm-footer-inner{padding:32px 18px 0}}

@media screen{.rpm-config-header{background:#090a0cf5;border-bottom:1px solid #282a30}.rpm-config-header .store-header{display:flex;justify-content:space-between}.rpm-config-header .brand{min-width:0}.rpm-config-header .brand img{max-width:100%}.rpm-config-header .store-nav{flex-shrink:0}.rpm-store-footer{margin-top:48px}}
/* Single document scroller; keep the sidebar reachable at every screen height. */
@media screen{
 html{overflow-y:auto;scrollbar-gutter:stable;scroll-behavior:auto}
 body{overflow:visible}
 .workspace{align-items:start;min-width:0}
 .setup,.results{min-width:0}
 .results{align-self:start;max-height:none;overflow:visible;overflow-anchor:none}
 .summary .price-block,.summary #quote-details{overflow-anchor:none}
 .choice-group,.fieldset{scroll-margin-block:16px}
}
@media screen and (min-width:1025px){
 .workspace>.results{position:sticky;top:var(--results-top,16px);bottom:auto;max-height:none;overflow:visible}
}
@media screen and (max-width:1024px){
 .workspace>.results{position:static;top:auto}
}
html:has(.gallery-lightbox[open]){overflow:hidden}
@media screen{
 .setup .panel-heading{display:grid;gap:12px}
 .setup #wizard-family[hidden],.setup #wizard-stage[hidden],.setup #wizard-finish[hidden],.wizard-controls [hidden]{display:none!important}
 .setup #wizard-stage{min-height:290px;display:grid;align-content:center}
 .setup #wizard-family{min-height:240px;display:grid;align-content:center;gap:12px}
 .setup .fieldset{margin:0;padding:0;border:0;min-width:0}
 .setup .choice-group{padding:0;border:0;min-width:0}
 .setup .choice-group>legend{font-size:clamp(1.35rem,2.4vw,2rem);font-weight:750;margin-bottom:20px;line-height:1.2}
 .setup .choice-tile{min-height:58px}
 .wizard-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:16px;border-top:1px solid var(--edge)}
 #wizard-counter{flex:1;text-align:center;color:var(--muted);font-size:.8rem}
 .wizard-controls button{min-height:44px}
 #wizard-finish{display:grid;gap:12px;justify-items:start}
 #wizard-finish h3{font-size:1.6rem;margin:0}
 @media(max-width:700px){.setup #wizard-stage{min-height:240px}.setup #wizard-family{min-height:180px}.wizard-controls{gap:6px}}
}
@media screen{
 html,body{overflow-anchor:none}
 .setup #wizard-stage,.setup #wizard-family{min-height:320px;align-content:start}
 .setup .wizard-controls{min-height:61px}
 .setup .choice-group>legend{margin-top:0}
 @media(max-width:700px){.setup #wizard-stage,.setup #wizard-family{min-height:300px}}
}
/* Mobile: the fixed purchase bar replaces the duplicate quote card. */
@media screen and (max-width:767px){
 .results>.summary{display:none!important}
 .results{gap:0}
}
/* Phone-first controls: one document scroll, large targets and a single purchase bar. */
.mobile-review,.mobile-contact{display:none}
@media screen and (max-width:767px){
 main{padding:18px 14px 0}
 .intro{margin-bottom:20px}
 .intro .eyebrow{font-size:.64rem;letter-spacing:.08em}
 .intro h1{font-size:clamp(1.65rem,6.6vw,2.1rem);line-height:1.12;letter-spacing:-.04em}
 .intro-copy{font-size:.83rem;line-height:1.45;margin-top:8px}
 .workspace{gap:20px}
 .setup{gap:12px}
 .setup .panel-heading{gap:10px}
 .setup-heading h2{font-size:1rem}
 .choice-progress{display:none}
 .setup #wizard-stage,.setup #wizard-family{min-height:230px;align-content:start}
 .setup-form,.fieldsets,.fields{gap:12px}
 .setup .choice-group>legend{font-size:1.35rem;margin-bottom:12px}
 .setup .choice-group>legend span{font-size:.75rem}
 .setup .choices,.setup .choices-flange,.setup .choices-wastegate{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .setup .choice-tile,.setup .choices-wastegate .choice:not(.choice-full) .choice-tile{min-height:56px;padding:12px 25px 12px 10px;font-size:.88rem;text-align:left;overflow-wrap:anywhere}
 .setup .choice-tile::after,.setup .choices-wastegate .choice:not(.choice-full) .choice-tile::after{right:9px;top:50%;width:14px;height:14px;transform:translateY(-50%)}
 .family-tabs a{min-height:64px;font-size:1rem}
 .setup .wizard-controls{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;min-height:60px;padding-top:10px}
 #wizard-back{grid-column:1;grid-row:1}
 #wizard-counter{grid-column:2;grid-row:1;font-size:.75rem;white-space:nowrap}
 #wizard-next{grid-column:3;grid-row:1}
 .wizard-controls button{min-height:48px;padding:10px 8px;font-size:.86rem}
 .setup>.hint,.option-tip,.wg-live{font-size:.77rem;line-height:1.4}
 .mobile-review:not(:empty){display:grid;gap:0;width:100%;margin:0}
 .mobile-review .line{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;font-size:.83rem;padding:8px 0;border-bottom:1px solid var(--edge)}
 .mobile-review dd{margin:0;text-align:right;overflow-wrap:anywhere}
 .mobile-contact{display:inline-flex;align-items:center;min-height:44px;font-size:.85rem;color:var(--muted)}
 .mobile-quote{grid-template-columns:minmax(0,1fr) minmax(128px,1fr);gap:10px;padding:8px max(14px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
 .mobile-price-label{font-size:.68rem;color:var(--muted);line-height:1.2}
 .mobile-quote strong{font-size:1.2rem}
 .mobile-quote button{min-height:50px;padding:10px 8px;line-height:1.2;font-size:.85rem}
 .mobile-quote button:disabled{opacity:.5}
 .results>.workshop-gallery{margin-top:0}
 .rpm-config-header .store-header{gap:6px}
 .rpm-config-header .store-nav{gap:3px;flex-shrink:1;min-width:0}
 .rpm-config-header .nav-link{padding-inline:6px;font-size:.74rem;min-height:44px}
 .rpm-config-header .nav-icon{width:36px;min-height:44px}
 .rpm-config-header .brand{flex-shrink:0}
}
@media screen and (max-width:360px){.rpm-config-header .store-header{flex-wrap:wrap}.rpm-config-header .store-nav{margin-left:auto}.setup .choice-tile{font-size:.82rem}}

/* Hide footer only on phone-sized manifold configurator screens. */
@media screen and (max-width:767px){.rpm-store-footer{display:none!important}}
/* Phone app shell: header, progress, active page, gallery and bottom navigation. */
.phone-step-header,#phone-back,#phone-next{display:none}
#phone-review-dialog{border:1px solid var(--edge);background:var(--surface);color:var(--text);border-radius:16px;padding:0;width:min(420px,calc(100% - 24px));max-height:80dvh}
#phone-review-dialog::backdrop{background:#000a}
.phone-review-panel{padding:16px;display:grid;gap:12px}
.phone-review-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
.phone-review-heading button{width:44px;padding:0;font-size:24px}
@media screen and (max-width:767px){
 html{height:100%;overflow:hidden;scrollbar-gutter:auto}
 body{height:100dvh;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;overflow:hidden;padding:0!important}
 .rpm-config-header{min-width:0;padding-top:env(safe-area-inset-top,0px)}
 .rpm-config-header .store-header{min-height:54px;padding:4px max(12px,env(safe-area-inset-right,0px)) 4px max(12px,env(safe-area-inset-left,0px));flex-wrap:nowrap;gap:4px}
 .rpm-config-header .brand img{width:clamp(78px,23vw,110px);height:auto;max-height:36px}
 .rpm-config-header .store-nav{gap:2px;margin:0}
 .rpm-config-header .nav-link{padding-inline:6px;min-height:44px;font-size:.73rem}
 .rpm-config-header .nav-icon{width:44px}
 main{width:100%;min-height:0;min-width:0;display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:10px;padding:10px max(14px,env(safe-area-inset-right,0px)) 8px max(14px,env(safe-area-inset-left,0px));overflow:hidden}
 .intro{margin:0}
 .intro .eyebrow,.intro-copy{display:none}
 .intro h1{font-size:clamp(1.05rem,4.7vw,1.35rem);line-height:1.2;margin:0;letter-spacing:-.025em}
 .phone-step-header{display:grid;gap:4px}
 .phone-step-header>div{display:flex;align-items:center;justify-content:space-between;gap:8px}
 #phone-counter{font-size:.77rem;font-weight:650;color:var(--muted)}
 #phone-review{min-height:44px;background:transparent;border:0;padding:0 6px;font-size:.78rem;color:var(--text)}
 #phone-progress{width:100%;height:4px;appearance:none;border:0;border-radius:4px;overflow:hidden;background:var(--edge);color:var(--accent)}
 #phone-progress::-webkit-progress-bar{background:var(--edge)}
 #phone-progress::-webkit-progress-value{background:var(--accent)}
 #phone-progress::-moz-progress-bar{background:var(--accent)}
 .workspace{min-height:0;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:8px;align-items:stretch}
 .workspace>.setup{min-height:0;display:block;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;padding:2px 2px 6px;container-type:normal}
 .setup .setup-heading,.setup #configuration-progress,.setup .wizard-controls,.setup>.hint{display:none}
 .setup .panel-heading{display:block}
 .setup #wizard-stage,.setup #wizard-family{min-height:0;align-content:start;gap:8px}
 .setup .choice-group>legend{font-size:1.25rem;line-height:1.2;margin:0 0 12px}
 .setup .step-label{font-size:.78rem;margin:0}
 .setup .family-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
 .setup .family-tabs a{min-height:58px;font-size:.95rem;background:#1a1c20;border-color:#34363d}
 .setup .family-tabs a.phone-selected,.setup .other-manifolds a.phone-selected{background:#321b24;border-color:var(--accent)}
 .setup .choices{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 .setup .choice-tile,.setup .choices-wastegate .choice:not(.choice-full) .choice-tile{min-height:50px;padding:9px 26px 9px 10px;font-size:.88rem}
 .setup .choice-group:not(:has(.choice:nth-child(5))) .choices:not(.choices-flange):not(.choices-wastegate){grid-template-columns:minmax(0,1fr)}
 .setup .option-tip,.setup .wg-live{font-size:.75rem;line-height:1.3;margin-top:6px}
 .setup #wizard-finish{gap:8px}
 .setup #wizard-finish h3{font-size:1.3rem}
 .mobile-review .line{padding:5px 0;font-size:.78rem}
 .workspace>.results{display:block;min-height:0}
 .results>.workshop-gallery{border:0;background:transparent;padding:0;gap:3px}
 .results>.workshop-gallery h2{font-size:.72rem;color:var(--muted);padding:0}
 .workshop-mosaic{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 .mosaic-photo,.mosaic-main,.mosaic-photo:not(.mosaic-main){grid-column:auto;aspect-ratio:auto;height:clamp(44px,9dvh,72px)}
 .gallery-caption{display:none}
 .mobile-quote{position:relative;inset:auto;display:grid;grid-template-columns:44px minmax(0,1fr) minmax(104px,1fr);gap:8px;padding:8px max(12px,env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));background:#202228;box-shadow:none}
 #phone-back,#phone-next{display:inline-flex}
 #phone-back{min-width:44px;min-height:48px;padding:0;font-size:1.25rem;background:#292c32}
 .mobile-quote button{min-height:48px;font-size:.84rem;padding:8px}
 .mobile-quote strong{font-size:clamp(.95rem,4vw,1.25rem)}
 .mobile-quote small{font-size:.66rem;max-height:3em;overflow:auto}
 .mobile-quote .mobile-price-label{font-size:.68rem}
}
@media screen and (max-width:767px) and (max-height:710px){.workspace>.results{display:none}.workspace{grid-template-rows:minmax(0,1fr)}}
@media screen and (max-width:360px){.rpm-config-header .nav-icon{width:36px}.rpm-config-header .nav-link{padding-inline:4px}.mobile-quote{gap:5px;grid-template-columns:44px minmax(0,1fr) minmax(94px,1fr)}}
/* Mobile: the central grid must stretch, not be vertically centered by main's legacy auto margins. */
@media screen and (max-width:767px){
 body{grid-template-rows:auto minmax(0,1fr) auto;align-items:stretch}
 body>main{margin:0 auto;align-self:stretch;height:100%;min-height:0;max-height:100%;align-content:stretch;grid-template-rows:max-content max-content minmax(0,1fr);gap:8px;padding-top:14px;padding-bottom:10px}
 .intro h1{font-size:clamp(1.05rem,4.7vw,1.35rem);line-height:1.2}
 .phone-step-header{gap:2px}
 .workspace{height:100%;min-height:0;align-content:stretch;grid-template-rows:minmax(0,1fr) auto;gap:12px}
 .workspace>.setup{align-self:stretch;min-height:0;padding:4px 2px 6px}
 .workspace>.results{align-self:end}
 .results>.workshop-gallery{overflow:visible}
 .workshop-mosaic{padding:2px;gap:6px}
 .mosaic-photo{outline-offset:-2px}
 .mosaic-photo:hover{outline:none}
 .mosaic-photo:focus-visible{outline:2px solid #ff91a2;outline-offset:-2px}
 .phone-review-step #wizard-finish>.step-label,.phone-review-step #wizard-finish>.hint{display:none}
 .phone-review-step #wizard-finish{gap:8px}
 .phone-review-step .mobile-review .line{border-top:0;border-bottom:1px solid var(--edge);padding:6px 0}
 .phone-review-step #wizard-finish>.button{min-height:44px;font-size:.86rem}
 .phone-review-step #wizard-finish>.mobile-contact{min-height:44px;font-size:.8rem}
}
@media screen and (max-width:767px) and (max-height:710px){.workspace{grid-template-rows:minmax(0,1fr)}}
/* Desktop: two-column page from the title down, with a viewport-fitted sticky quote. */
@media screen and (min-width:1025px){
 main{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:clamp(24px,3vw,48px);row-gap:24px;align-items:start;max-width:1460px;padding-top:clamp(16px,2.5vh,30px)}
 main>.intro{grid-column:1;grid-row:1;margin:0;min-width:0}
 .intro h1{font-size:clamp(1.9rem,3vw,3rem);line-height:1.08;letter-spacing:-.04em}
 .desktop-title-line{display:block}
 main>.workspace{display:contents}
 .workspace>.setup{grid-column:1;grid-row:2;min-width:0}
 .workspace>.results{grid-column:2;grid-row:1/3;align-self:start;position:sticky;top:var(--results-top,16px);min-width:0;gap:12px}
 .summary{padding:clamp(14px,1.4vw,20px);gap:10px}
 .summary #quote-details:not(:empty){display:grid;grid-template-columns:minmax(0,1fr);gap:0;padding-bottom:8px}
 .summary #quote-details .line{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:12px;padding:4px 0;font-size:.81rem;line-height:1.3}
 .summary #quote-details dd{text-align:right;overflow-wrap:anywhere}
 .summary .panel-heading{padding-bottom:8px}
 .summary .build-info{gap:4px}
 .summary .price-block{padding-top:8px}
 .summary .actions{gap:5px}
 .summary .actions>button,.summary .actions>.button{min-height:36px}
 .summary .actions>a[href*="m.me"]{min-height:28px}
 .results .workshop-gallery{padding:8px;gap:5px}
 .workshop-mosaic{height:var(--gallery-height,180px);gap:5px}
 .gallery-caption{font-size:.68rem}
}
@media screen and (min-width:1025px) and (max-height:850px){
 main{padding-top:16px;row-gap:16px}
 .summary{padding:12px;gap:7px}
 .summary #quote-details .line{padding:3px 0;font-size:.76rem}
 .summary .build-info{gap:3px}
 .summary .actions>button,.summary .actions>.button{min-height:34px}
 .summary .price{font-size:1.85rem}
}
/* Mobile: use spare space for actual workshop photographs, not a blank spacer.
   The gallery grows/shrinks with the active step and the footer stays in place. */
@media screen and (max-width:767px){
 .workspace{display:flex;flex-direction:column;justify-content:flex-start;gap:12px}
 .workspace>.setup{flex:0 1 auto;min-height:0;max-height:100%;overflow-y:auto;align-self:stretch}
 .workspace>.results{flex:1 0 92px;min-height:92px;align-self:stretch;container-type:size;container-name:phone-photos}
 .results>.workshop-gallery{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);gap:5px}
 .results>.workshop-gallery h2{font-size:.77rem;line-height:1.25}
 .results .workshop-mosaic{height:100%;min-height:0;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:minmax(0,1fr);gap:6px;padding:0}
 .results .mosaic-photo,.results .mosaic-main,.results .mosaic-photo:not(.mosaic-main){height:100%;min-height:0;aspect-ratio:auto;grid-column:auto}
 .results .mosaic-photo img{width:100%;height:100%;object-fit:contain}
 .phone-review-step .workspace>.results{flex:0 0 92px;margin-top:auto}
 .phone-review-step .workspace>.setup{flex:0 1 auto}
 .phone-review-step #wizard-finish>.hint,.phone-review-step #wizard-finish>.step-label{display:none!important}
 .phone-review-step .mobile-review .line{border-top:0;border-bottom:1px solid var(--edge);padding:5px 0}
 .phone-review-step #wizard-finish h3{margin:0}
}
@container phone-photos (min-height:220px){
 .results .workshop-mosaic{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:minmax(0,1.5fr) minmax(0,1fr)}
 .results .mosaic-main{grid-column:1/-1}
}
@media screen and (max-width:767px) and (max-height:710px){
 .workspace>.results{display:none}
 .workspace>.setup{flex:1 1 auto}
}
/* Workshop photographs introduce the product on mobile; subsequent pages focus on choices. */
@media screen and (max-width:767px){
 body:not(.phone-family-step) .workspace>.results{display:none!important}
 body:not(.phone-family-step) .workspace>.setup{flex:1 1 auto;min-height:0}
 body.phone-family-step .workspace>.results{display:block;flex:1 1 92px;min-height:0}
 body.phone-family-step .workspace>.setup{flex:0 1 auto}
}
@media screen and (max-width:767px) and (max-height:520px){
 body.phone-family-step .workspace>.results{display:none}
 body.phone-family-step .workspace>.setup{flex:1 1 auto}
}
/* Mobile workshop bottom sheet: no changes to the wizard's scroll or step state. */
#phone-gallery-toggle{display:none}
#phone-gallery-sheet{display:none}
@media screen and (max-width:767px){
 .mobile-quote{row-gap:6px}
 #phone-gallery-toggle{grid-column:1/-1;min-height:44px;display:flex;align-items:center;justify-content:flex-start;gap:8px;width:100%;margin:0;padding:0 4px 4px;border:0;border-bottom:1px solid var(--edge);border-radius:0;background:transparent;color:var(--text);font-size:.78rem;text-align:left}
 #phone-gallery-toggle svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;color:var(--muted)}
 #phone-gallery-toggle small{margin-left:auto;font-size:.7rem;white-space:nowrap;color:var(--muted)}
 #phone-gallery-toggle .phone-gallery-chevron{width:20px;height:20px}
 body.phone-family-step #phone-gallery-toggle{display:none}
 #phone-gallery-sheet[open]{display:block;position:fixed;inset:auto 0 0;margin:0;width:100%;max-width:none;max-height:85dvh;padding:0;border:1px solid var(--edge);border-bottom:0;border-radius:20px 20px 0 0;background:#191b20;color:var(--text);overflow-y:auto;overscroll-behavior:contain}
 #phone-gallery-sheet::backdrop{background:#0009}
 .phone-gallery-sheet-content{padding:10px max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));display:grid;gap:12px}
 .phone-gallery-grip{width:36px;height:4px;background:#777b83;border-radius:8px;justify-self:center}
 .phone-gallery-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}
 .phone-gallery-heading h2{font-size:1.08rem}
 .phone-gallery-close{width:44px;height:44px;flex:none;border-radius:50%;padding:0;font-size:1.6rem}
 .phone-gallery-photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .phone-gallery-photo{display:block;min-width:0;overflow:hidden;border-radius:8px;background:#25272c;aspect-ratio:3/2}
 .phone-gallery-photo-main{grid-column:1/-1;aspect-ratio:16/9}
 .phone-gallery-photo img{width:100%;height:100%;display:block;object-fit:contain}
 .phone-gallery-note{font-size:.75rem;color:var(--muted)}
}
@media screen and (max-width:767px) and (max-height:520px){body.phone-family-step #phone-gallery-toggle{display:flex}}
@media screen and (max-width:767px) and (prefers-reduced-motion:no-preference){#phone-gallery-sheet[open]{animation:phoneGalleryReveal .2s ease-out}@keyframes phoneGalleryReveal{from{transform:translateY(100%);opacity:.5}to{transform:translateY(0);opacity:1}}}
/* Compact mobile final review; reserve room even for iOS overlay scrollbars. */
@media screen and (max-width:767px){
 .workspace>.setup{padding-inline:2px 12px;scrollbar-gutter:stable;scrollbar-width:thin}
 body:has(#wizard-finish:not([hidden])) .workspace>.results{display:none!important}
 body:has(#wizard-finish:not([hidden])) .workspace>.setup{flex:1 1 auto;min-height:0}
 #wizard-finish{min-width:0;gap:8px}
 #wizard-finish>.step-label,#wizard-finish>.hint{display:none!important}
 #wizard-finish>h3{margin:0 0 2px;font-size:1.2rem;line-height:1.25}
 #wizard-finish .mobile-review{min-width:0;gap:0}
 #wizard-finish .mobile-review .line{grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);align-items:start;gap:10px;padding:6px 0;border-top:0;border-bottom:1px solid var(--edge);font-size:.79rem;line-height:1.3}
 #wizard-finish .mobile-review dt,#wizard-finish .mobile-review dd{min-width:0;overflow-wrap:anywhere}
 #wizard-finish .mobile-review dd{text-align:right}
 #wizard-finish>.button,#wizard-finish>.mobile-contact{margin:0;min-height:44px;font-size:.81rem}
 #wizard-finish>.mobile-contact{padding:0}
}
/* First phone step: platform selection has only a full-width continue action. */
@media screen and (max-width:767px){
 body.phone-family-step .mobile-quote{grid-template-columns:minmax(0,1fr);gap:0}
 body.phone-family-step .mobile-quote .mobile-price-content,
 body.phone-family-step #phone-back,
 body.phone-family-step #phone-gallery-toggle{display:none!important}
 body.phone-family-step #phone-next{grid-column:1/-1;width:100%;min-height:50px}
}
/* Mobile: price starts on step four, never on the first three steps. */
@media screen and (max-width:767px){
 body.phone-hide-price:not(.phone-family-step) .mobile-quote{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 body.phone-hide-price .mobile-quote .mobile-price-content,
 body.phone-hide-price #phone-gallery-toggle{display:none!important}
 body.phone-hide-price:not(.phone-family-step) #phone-back,
 body.phone-hide-price:not(.phone-family-step) #phone-next{width:100%;min-height:50px}
}
 .phone-back-label{display:none}
@media screen and (max-width:767px){
 body.phone-hide-price:not(.phone-family-step) #phone-back{font-size:.84rem;gap:6px}
 body.phone-hide-price:not(.phone-family-step) .phone-back-label{display:inline}
}
/* Clear contextual guidance for two external wastegate outlets. */
@media screen{
 .wg-count-notice{margin:8px 0;padding:10px 12px;border:1px solid #6b3b48;border-left:3px solid var(--accent);border-radius:8px;background:#291c23;color:#f5dce3;font-size:.86rem;font-weight:600;line-height:1.4;overflow-wrap:anywhere}
 .wg-live:empty{display:none}
}
@media screen and (max-width:767px){
 .wg-count-notice{margin:6px 0 8px;padding:8px 10px;font-size:.79rem;line-height:1.35}
}
/* Individual EGT editor: compact positions; editing happens in a separate dialog. */
.egt-custom-choice{grid-column:1/-1}
.egt-custom-choice .choice-tile{min-height:54px}
#egt-editor[hidden],.egt-dialog [hidden]{display:none!important}
#egt-editor{display:grid;gap:8px;min-width:0;margin-top:8px}
#egt-positions{display:grid;gap:6px}
.egt-editor-note,#egt-count{font-size:.77rem;line-height:1.35;color:var(--muted);margin:0}
.egt-position{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px;border:1px solid var(--edge);border-radius:8px;background:#1f2229;color:var(--text);text-align:left}
.egt-position-icon{flex:none;padding:6px;background:#39212b;color:#ff728c;border-radius:6px;font-size:.73rem;font-weight:800}
.egt-position-label{flex:1;min-width:0;font-size:.84rem;overflow-wrap:anywhere}
#egt-add{width:100%;min-height:44px}
.egt-dialog{width:min(440px,calc(100% - 24px));max-height:85dvh;padding:0;border:1px solid var(--edge);border-radius:16px;background:#191b20;color:var(--text);overflow:auto}
.egt-dialog::backdrop{background:#000a}
.egt-dialog-content{display:grid;gap:12px;padding:16px}
.egt-dialog-head,.egt-dialog-actions{display:flex;align-items:center;justify-content:space-between;gap:10px}
.egt-dialog-head h2{font-size:1.15rem;margin:0}
.egt-dialog-head .egt-close{min-width:44px;min-height:44px;font-size:1.4rem}
.egt-dialog label{display:grid;gap:5px;font-size:.86rem}
.egt-dialog select,.egt-dialog textarea{width:100%;min-height:44px;background:#252830;color:var(--text);border:1px solid var(--edge);border-radius:7px;padding:9px;font:inherit}
.egt-dialog-actions>*{flex:1;min-height:44px}
.egt-dialog a.primary{display:flex;justify-content:center;align-items:center;min-height:44px;text-decoration:none}
@media screen and (max-width:767px){
 .egt-dialog{position:fixed;inset:auto 0 0;margin:0;width:100%;max-width:none;border-radius:16px 16px 0 0}
 .egt-dialog-content{padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}
 .setup .egt-custom-choice .choice-tile{min-height:44px}
 .egt-position{min-height:44px}
}
#egt-count.egt-limit-error{color:#ff728c;font-weight:650}
</style></head>
<body><header class="rpm-config-header"><div class="store-header">
<a class="brand" href="/" aria-label="Strona główna RPM Custom"><img src="/optimized/logo.webp" width="1024" height="350" alt="RPM Custom"></a>
<nav class="store-nav" aria-label="Nawigacja sklepu">
<a class="nav-link" href="/sklep">Sklep</a><a class="nav-link" href="/#rpm-motolab">MotoLab</a>
<a class="nav-icon" href="/account" aria-label="Moje konto"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg></a>
<a class="nav-icon" href="/koszyk" aria-label="Koszyk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h3l2.5 12h11l3-9h-16"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg></a>
</nav></div></header>
<main><section class="intro" aria-labelledby="page-title"><p class="eyebrow">RPM Custom / Performance Builder</p>
<h1 id="page-title">Konfigurator kolektora <span class="desktop-title-line">wydechowego Turbo</span></h1><p class="intro-copy">Wybierz platformę, dopasuj parametry i zamów kolektor wykonany specjalnie dla Ciebie.</p></section>
<div class="phone-step-header"><div><span id="phone-counter" aria-live="polite">Krok 1 / 8</span><button type="button" id="phone-review">Twój wybór ▾</button></div><progress id="phone-progress" max="8" value="1" aria-label="Postęp konfiguracji"></progress></div><div class="workspace"><section class="panel setup" aria-labelledby="setup-title"><div class="panel-heading"><div class="setup-heading"><h2 id="setup-title">Skonfiguruj kolektor</h2>
${requiredGroups.length?`<p class="choice-progress" id="choice-progress" aria-live="polite">${requiredGroups.length-missing} z ${requiredGroups.length} wymaganych</p>`:''}</div>
${requiredGroups.length?`<progress id="configuration-progress" class="configuration-progress" max="${requiredGroups.length}" value="${requiredGroups.length-missing}" aria-label="Postęp wymaganych opcji"></progress>`:''}
<div id="wizard-family"><p class="step-label">01 / Rodzina silnika</p><nav class="tabs family-tabs" aria-label="Rodzina kolektora">${manifoldFamilies.map(item=>`<a href="?rodzina=${item.id}"${familyChosen&&item.id===family.id&&(!explicitProduct||item.sku===explicitProduct.sku)?' aria-current="true"':''}>${item.label}</a>`).join('')}</nav>
${extraProducts.length?`<details class="other-manifolds"${extraProducts.some(item=>item.sku===explicitProduct?.sku)?' open':''}>
<summary>Inne kolektory</summary><nav class="tabs" aria-label="Inne kolektory">${extraProducts.map(item=>`<a href="?produkt=${encodeURIComponent(item.sku)}"${item.sku===explicitProduct?.sku?' aria-current="true"':''}>${escape(item.name)}</a>`).join('')}</nav></details>`:''}</div></div>
<form class="setup-form"${familyChosen?'':' hidden'} method="get" action="${manifoldConfiguratorPath}#wycena">
<input type="hidden" name="rodzina" value="${familyChosen?family.id:''}">${explicitProduct?`<input type="hidden" name="produkt" value="${escape(explicitProduct.sku)}">`:''}
<div class="fieldsets" id="wizard-stage">${fieldsets.flatMap(section=>section.groups).map(group=>`<div class="fieldset"><div class="fields">${choiceGroup(group)}</div></div>`).join('')}<div id="wizard-finish" hidden><p class="step-label">Podsumowanie</p><h3>Konfiguracja gotowa</h3><p class="hint">Sprawdź wybrane opcje i cenę. Możesz wrócić i zmienić dowolny parametr.</p><dl id="mobile-review" class="mobile-review"></dl><button class="button" type="button">Edytuj konfigurację</button><a class="mobile-contact" href="https://m.me/RPMCustomPL" target="_blank" rel="noopener noreferrer">Zapytaj na Messengerze</a></div></div>
<p class="hint form-status" id="form-status" role="status"></p><noscript><button class="primary" type="submit">Pokaż wycenę</button></noscript></form><div class="wizard-controls"><button type="button" class="button" id="wizard-back" hidden>← Wstecz</button><span id="wizard-counter" aria-live="polite"></span><button type="button" class="primary" id="wizard-next" hidden>Dalej →</button></div>
<p class="hint">Przed wykonaniem potwierdzamy położenie turbosprężarki, miejsce w nadwoziu i mocowanie wastegate.</p></section>
<aside class="results" aria-label="Wycena kolektora">
<section class="panel summary" id="wycena" aria-labelledby="summary-title" tabindex="-1"><div class="panel-heading"><p class="eyebrow">Twoja konfiguracja</p><h2 id="summary-title">${escape(familyChosen?(explicitProduct?productLabel:family.label):"Wybierz platformę")}</h2><p class="summary-subtitle">Kolektor wydechowy Turbo</p></div>
<dl id="quote-details">${details.map(({label,value})=>`<div class="line"><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
<p id="quote-invalid" class="message" role="status"${invalid?'':' hidden'}>Część opcji zmieniła się lub nie pasuje do wybranej flanszy. Sprawdź formularz.</p>
${!product&&query.has('produkt')?'<p class="message">Wybrany wariant jest chwilowo niedostępny w konfiguratorze.</p>':''}
<div class="build-info"><div class="build-item"><span class="build-label">Produkcja</span><strong>Ręczna · TIG</strong></div>${product?.leadTime?`<div class="build-item"><span class="build-label">Termin</span><strong>${escape(product.leadTime)}</strong></div>`:''}${product?.attributes?.['Materiał']?`<div class="build-item"><span class="build-label">Materiał</span><strong>${escape(product.attributes['Materiał'])}</strong></div>`:''}</div><div class="price-block"><p class="price-label">Cena brutto</p><p class="price" data-quote-price>${!familyChosen?'—':price===null?'Wycena indywidualna':escape(money(price))}</p><p class="note" data-quote-note aria-live="polite">${status}</p></div><div class="actions"><button type="button" class="primary" data-cart-add hidden disabled>Dodaj do koszyka</button>
<a class="button" href="https://m.me/RPMCustomPL" target="_blank" rel="noopener noreferrer">Zapytaj na Messengerze</a><p id="cart-status" class="hint" role="status"></p></div>
</section>
<section class="workshop-gallery" id="galeria" aria-labelledby="gallery-title" tabindex="-1">
<h2 id="gallery-title">Kolektory z warsztatu</h2>
<div class="workshop-mosaic" aria-label="Zdjęcia poglądowe kolektorów">${workshopGallery.map(({photo,alt},index)=>`<a class="mosaic-photo${index===0?' mosaic-main':''}" href="${escape(photo)}" data-gallery-open aria-label="Powiększ zdjęcie: ${escape(alt)}"><img src="${escape(photo)}" alt="${escape(alt)}" width="1200" height="800" loading="lazy"></a>`).join('')}</div><p class="gallery-caption">Zdjęcia poglądowe · kliknij, aby powiększyć</p></section></aside></div>
</main><div class="mobile-quote" hidden><button type="button" id="phone-gallery-toggle" aria-controls="phone-gallery-sheet" aria-expanded="false" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 5"/></svg><span>Zdjęcia kolektorów</span><small>${workshopGallery.length} zdjęcia</small><svg class="phone-gallery-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button><button type="button" id="phone-back" aria-label="Wstecz">←<span class="phone-back-label"> Wstecz</span></button><div class="mobile-price-content"><span class="mobile-price-label">Cena brutto</span><strong data-quote-price>${!familyChosen?'—':price===null?'Wycena indywidualna':escape(money(price))}</strong><small data-quote-note>${status}</small></div><button type="button" class="primary" id="phone-next" hidden disabled>Dalej →</button><button type="button" class="primary" data-cart-add hidden disabled>Dodaj do koszyka</button></div>${storefrontFooter()}<dialog id="egt-edit-dialog" class="egt-dialog" aria-labelledby="egt-edit-title"><div class="egt-dialog-content"><div class="egt-dialog-head"><h2 id="egt-edit-title">Pozycja EGT</h2><button class="button egt-close" type="button" aria-label="Zamknij">×</button></div><label>Miejsce montażu<select id="egt-place"><option value="runner">Runner</option><option value="collector">Zbiorczy</option></select></label><label>Ilość sztuk<select id="egt-qty"></select></label><label>Wyposażenie<select id="egt-type"><option value="none">Same króćce</option><option value="straight">Termopara prosta</option><option value="angle">Termopara kątowa</option></select></label><p id="egt-wire" class="egt-editor-note" hidden>Przewód termopary: 2 m</p><p id="egt-edit-error" role="status" class="egt-editor-note"></p><div class="egt-dialog-actions"><button type="button" class="button" id="egt-remove">Usuń</button><button type="button" class="primary" id="egt-save">Zatwierdź</button></div></div></dialog><dialog id="egt-request-dialog" class="egt-dialog" aria-labelledby="egt-request-title"><div class="egt-dialog-content"><div class="egt-dialog-head"><h2 id="egt-request-title">Zapytanie o wycenę</h2><button type="button" class="button egt-close" aria-label="Zamknij">×</button></div><p>Skopiuj specyfikację i prześlij ją na Messengerze.</p><textarea id="egt-request-text" rows="9" readonly aria-label="Specyfikacja kolektora"></textarea><button type="button" class="button" id="egt-copy">Kopiuj specyfikację</button><a class="primary" href="https://m.me/RPMCustomPL" target="_blank" rel="noopener noreferrer">Otwórz Messenger</a><p id="egt-copy-status" role="status"></p></div></dialog><dialog id="phone-review-dialog" aria-label="Twoja konfiguracja"><div class="phone-review-panel"><div class="phone-review-heading"><h2>Twój wybór</h2><button type="button" aria-label="Zamknij podsumowanie">×</button></div><dl id="phone-review-rows"></dl></div></dialog><dialog id="phone-gallery-sheet" aria-labelledby="phone-gallery-title"><div class="phone-gallery-sheet-content"><div class="phone-gallery-grip" aria-hidden="true"></div><div class="phone-gallery-heading"><h2 id="phone-gallery-title">Kolektory z warsztatu</h2><button class="phone-gallery-close" type="button" aria-label="Zamknij galerię">×</button></div><div class="phone-gallery-photos">${workshopGallery.map(({photo,alt},index)=>`<a class="phone-gallery-photo${index===0?' phone-gallery-photo-main':''}" href="${escape(photo)}" data-gallery-open aria-label="Powiększ zdjęcie: ${escape(alt)}"><img src="${escape(photo)}" alt="${escape(alt)}" width="1200" height="800" loading="lazy"></a>`).join('')}</div><p class="phone-gallery-note">Zdjęcia poglądowe · dotknij, aby powiększyć</p></div></dialog><dialog class="gallery-lightbox" id="gallery-lightbox" aria-label="Podgląd zdjęcia kolektora"><div class="gallery-lightbox-panel"><button type="button" class="gallery-close" aria-label="Zamknij podgląd" autofocus>×</button><img id="gallery-preview" alt=""></div></dialog><script>${pageScript}</script></body></html>`;
 return new Response(html,{headers:{
  'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, follow',
  'Content-Security-Policy':`default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' https://res.cloudinary.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
 }});
}
