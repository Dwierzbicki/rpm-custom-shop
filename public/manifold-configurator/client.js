'use strict';
const data=JSON.parse(document.getElementById('config-data').textContent);
const root=document.getElementById('app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(v);
const steps=['Silnik i nadwozie','Flansza turbo','Wastegate','Wyposażenie','Podsumowanie'];
const mobileSteps=['Silnik / auto','Flansza','WG','Dodatki','Podsum.'];
const title=['Wybierz silnik i nadwozie','Wybierz flanszę turbosprężarki','Dobierz wastegate','Dopasuj wyposażenie','Sprawdź konfigurację'];
const desc=['Wybierz jednostkę napędową oraz platformę samochodu.','Wybierz typ mocowania pasujący do obudowy turbiny.','Wybierz sposób sterowania i średnicę wyjścia WG.','Dodaj pomiar temperatury spalin i izolację termiczną.','Potwierdź wybrane opcje i przekaż nam szczegóły projektu.'];
const fixed=['rpm-engine','rpm-chassis','rpm-flange','rpm-wg-diameter'];
const initial=new URLSearchParams(location.search);
let product=data.catalog.find(p=>p.sku===initial.get('produkt')||(!initial.has('produkt')&&p.family===initial.get('rodzina')))||null;
let options={},step=0,quote=null,revision=0,controller,busy=false,egtNote='',contact={name:'',email:'',notes:'',consent:false},attempt=null,notice='',completed=null;
const group=id=>product?.groups.find(g=>g.id===id);
const flange=()=>group('rpm-flange')?.options.find(o=>o.id===options.flansza);
const allowed=(g,o)=>!(g.id==='rpm-wg-diameter'&&o.id==='internal'&&!flange()?.internal)&&!(g.id==='rpm-egt'&&o.id.startsWith('egt-count-')&&Number(o.id.slice(10))>(flange()?.egtLimit??7));
if(product)for(const g of product.groups){
 let val=initial.get(g.field);
 if(g.id==='rpm-egt'&&(val==='yes'||val==='seven')){
  const alias=val==='yes'?'egt-count-1':'egt-count-7',legacy=g.options.find(o=>o.id===val),modern=g.options.find(o=>o.id===alias);
  if(legacy&&modern&&legacy.price===modern.price)val=alias;
 }
 if(val&&g.options.some(o=>o.id===val))options[g.field]=val;
}
function sanitize(){if(!product)return;for(const g of product.groups){if(!g.options.some(o=>o.id===options[g.field]&&allowed(g,o)))delete options[g.field];}if(!options.egt?.startsWith('egt-count-'))egtNote='';}
sanitize();
const groupsFor=s=>!product?[]:product.groups.filter(g=>s===0?fixed.slice(0,2).includes(g.id):s===1?g.id===fixed[2]:s===2?g.id===fixed[3]:s===3?!fixed.includes(g.id):false);
function ready(s){return !!product&&groupsFor(s).every(g=>!g.required||g.options.some(o=>o.id===options[g.field]&&allowed(g,o)));}
const fullyReady=()=>[0,1,2,3].every(ready);
const params=(privateNote=true)=>{const p=new URLSearchParams();if(product){if(product.family)p.set('rodzina',product.family);else p.set('produkt',product.sku);for(const g of product.groups)if(options[g.field])p.set(g.field,options[g.field]);}if(privateNote&&egtNote.trim())p.set('egt-note',egtNote.trim());return p;};
function saveContact(){for(const key of ['name','email','notes']){const el=document.getElementById('contact-'+key);if(el)contact[key]=el.value;}const c=document.getElementById('contact-consent');if(c)contact.consent=c.checked;const n=document.getElementById('egt-note');if(n)egtNote=n.value;}
function invalidate(){quote=null;attempt=null;notice='';completed=null;revision++;controller?.abort();}
function change(){sanitize();invalidate();history.replaceState(null,'','/konfigurator'+(params(false).size?'?'+params(false):''));render();updateQuote();}
function chooseProduct(sku,engine){saveContact();if(product?.sku!==sku){product=data.catalog.find(p=>p.sku===sku);options={};egtNote='';}if(engine)options.silnik=engine;change();}
function choose(field,value){saveContact();if(value)options[field]=value;else delete options[field];change();}
function go(s){if(busy||s<0||s>4||s>step&&!Array.from({length:s},(_,i)=>ready(i)).every(Boolean))return;saveContact();step=s;notice='';render();updateQuote();document.getElementById('stage-title').focus();window.scrollTo({top:0,behavior:'instant'});}
const delta=o=>o.price===0?'Bez dopłaty':(o.price>0?'+ ':'')+money(o.price);
function card(o,field,selected,disabled=false,extra=''){
 return '<button type="button" class="opt '+(o.image?'asset ':'')+extra+(selected?' selected':'')+'" data-field="'+esc(field)+'" data-value="'+esc(o.id)+'" aria-pressed="'+selected+'" '+(disabled?'disabled':'')+'><span class="marker" aria-hidden="true"></span>'+(o.image?'<img src="'+esc(o.image)+'" alt="" width="360" height="220">':'')+'<strong>'+esc(o.label)+'</strong><small>'+esc(delta(o))+'</small></button>';
}
function engineCards(){
 const items=data.catalog.flatMap(p=>{const g=p.groups.find(g=>g.id==='rpm-engine');return g?.options.length?g.options.map(o=>({p,o})): [{p,o:{id:'',label:p.family==='2jz-ge'?'2JZ-GE':p.engine||p.name,price:0}}];});
 return '<div class="subgroup">Silnik</div><div class="options engine">'+items.map(({p,o})=>'<button type="button" class="opt engine-card'+(p===product&&(!o.id||options.silnik===o.id)?' selected':'')+'" data-sku="'+esc(p.sku)+'" data-engine="'+esc(o.id)+'" aria-pressed="'+Boolean(p===product&&(!o.id||options.silnik===o.id))+'"><span class="marker" aria-hidden="true"></span><strong>'+esc(o.label)+'</strong><small>'+esc(p.family==='bmw'?'BMW • R6':p.family==='2jz-ge'?'Toyota • R6':p.name)+'</small></button>').join('')+'</div>';
}
function groupCards(g){
 const quantity=g.id==='rpm-egt'&&g.options.some(o=>o.id==='egt-count-1');
 if(quantity){
  const no=g.options.find(o=>o.id==='no'),sensor=g.options.find(o=>o.id==='egt-count-1'),active=options.egt?.startsWith('egt-count-'),count=active?options.egt:'egt-count-1';
  return '<h3 class="subgroup">'+esc(g.name)+'</h3><div class="options addons">'+(no?card(no,g.field,options.egt==='no'):'')+card({...g.options.find(o=>o.id===count),id:count,label:'Czujnik EGT (tulejka + termopara)'},g.field,!!active)+'</div>'+(active?'<label class="field">Ilość czujników<select id="egt-quantity">'+g.options.filter(o=>o.id.startsWith('egt-count-')&&allowed(g,o)).map(o=>'<option value="'+esc(o.id)+'" '+(o.id===count?'selected':'')+'>'+esc(o.label+' · '+delta(o))+'</option>').join('')+'</select></label><p class="muted">Maksymalnie '+(flange()?.egtLimit??7)+' szt. dla wybranej flanszy.</p><label class="field">Miejsce montażu EGT (opcjonalnie)<textarea id="egt-note" maxlength="500" rows="2" placeholder="Np. runner 1 i 6 + zbiorczy">'+esc(egtNote)+'</textarea></label>':'');
 }
 const empty=!g.required&&!g.options.some(o=>o.price===0&&o.id==='none')?[{id:'',label:'Bez dodatku',price:0}]:[];
 const mode=g.id==='rpm-chassis'?'chassis':g.id==='rpm-thermal-insulation'||g.id==='rpm-egt'?'addons':'';
 return '<h3 class="subgroup">'+esc(g.name)+(g.required?'':' <small>(opcjonalnie)</small>')+'</h3><div class="options '+mode+'">'+[...empty,...g.options].map(o=>card(o,g.field,(options[g.field]??'')===o.id,!allowed(g,o),g.id==='rpm-chassis'?'chassis-card':'')).join('')+'</div>';
}
function content(){
 if(step===0)return engineCards()+(product?groupsFor(0).filter(g=>g.id!=='rpm-engine').map(groupCards).join('')+(!group('rpm-chassis')?'<p class="note">Dopasowanie nadwozia ustalimy indywidualnie. Podaj model samochodu w uwagach.</p>':''):'');
 if(step===1)return groupsFor(1).map(groupCards).join('')+'<p class="note">Grafiki poglądowe flansz, nie są rysunkami wymiarowymi. Dopasowanie do turbiny wymaga potwierdzenia.</p>';
 if(step===2)return groupsFor(2).map(groupCards).join('')+'<p class="note">'+(flange()?.internal?'Wewnętrzny WG oznacza brak wyjść; przy zewnętrznym: '+esc(flange()?.wg)+'.':'Wybrana flansza wymaga '+esc(flange()?.wg||'zewnętrznego WG')+'.')+' Przy dwóch wyjściach oba mają tę samą średnicę.</p>';
 if(step===3)return groupsFor(3).map(groupCards).join('')||'<p class="note">Brak dodatkowych opcji dla tego kolektora.</p>';
 if(completed)return '<h3 class="success">Zapytanie '+esc(completed)+' zostało zapisane.</h3><p>RPM Custom skontaktuje się z Tobą w sprawie dopasowania i terminu wykonania.</p><button class="secondary" id="restart">Nowa konfiguracja</button>';
 return '<dl class="review" id="review"></dl><h3 class="subgroup">Dane kontaktowe</h3><form id="inquiry-form"><label class="field">Imię i nazwisko<input id="contact-name" autocomplete="name" maxlength="120" required value="'+esc(contact.name)+'"></label><label class="field">E-mail<input id="contact-email" type="email" autocomplete="email" maxlength="254" required value="'+esc(contact.email)+'"></label><label class="field">Szczegóły projektu (opcjonalnie)<textarea id="contact-notes" maxlength="2000" rows="4" placeholder="Model auta, turbina, oczekiwania…">'+esc(contact.notes)+'</textarea></label><label class="consent"><input type="checkbox" id="contact-consent" required '+(contact.consent?'checked':'')+'>Wyrażam zgodę na kontakt RPM Custom w celu obsługi tego zapytania. Dane nie są wykorzystywane do wysyłania reklam w ramach tego formularza.</label><p class="disclaimer">W sprawach dotyczących danych skontaktuj się z <a href="mailto:info@rpmcustom.pl">info@rpmcustom.pl</a>. Nie podawaj w uwagach danych wrażliwych ani informacji niezwiązanych z projektem.</p><div class="summary-buttons"><button class="cta" id="send" type="submit" disabled>Wyślij zapytanie</button></div></form>'+(data.shopEnabled?'<div class="summary-buttons"><button class="cta" id="cart" disabled>Dodaj do koszyka</button><button class="secondary" id="garage" disabled>Zapisz w garażu</button></div>':'');
}
function nav(mobile=false){return steps.map((s,i)=>'<button type="button" data-step="'+i+'" aria-label="'+s+'" class="step '+(i===step?'active':i<step&&ready(i)?'done':'')+'" '+(i===step?'aria-current="step"':'')+' '+(busy||i>step&&!Array.from({length:i},(_,j)=>ready(j)).every(Boolean)?'disabled':'')+'><span class="num">'+(i<step&&ready(i)?'✓':i+1)+'</span><span>'+(mobile?mobileSteps[i]:s)+'</span></button>').join('');}
function render(){
 if(data.unavailable||!data.catalog.length){root.innerHTML='<div class="container"><h1>Konfigurator kolektora turbo</h1><p class="note">Katalog jest chwilowo niedostępny. Spróbuj ponownie później lub skontaktuj się z RPM Custom.</p><a href="mailto:info@rpmcustom.pl">Kontakt z RPM Custom</a></div>';return;}
 root.innerHTML='<div class="container"><div class="top"><div class="eyebrow">RPM CUSTOM · KOLEKTORY TURBO</div><h1>Zbuduj swój kolektor</h1><p class="muted">Dopasuj kolektor do swojego projektu.</p></div><nav class="mobile-steps" aria-label="Etapy konfiguracji">'+nav(true)+'</nav><div class="workspace"><aside class="panel leftnav"><h2>Konfiguracja</h2><nav aria-label="Etapy konfiguracji">'+nav()+'</nav><div class="note">Kolektory wykonywane indywidualnie przez RPM Custom.</div></aside><section class="panel form"><h2 id="stage-title" tabindex="-1">'+title[step]+'</h2><p class="muted">'+desc[step]+'</p>'+content()+'<p class="error" id="message" role="status">'+esc(notice)+'</p><div class="actions"><span class="mobile-price"><small>Cena brutto</small><b id="mobile-price">—</b></span><button class="secondary" id="back" '+(step===0||busy?'disabled':'')+'>← Wstecz</button>'+(step<4?'<button class="cta" id="next" '+(!ready(step)||busy?'disabled':'')+'>'+(step===3?'Podsumowanie':'Dalej')+' →</button>':'')+'</div></section><aside><section class="panel spec"><h2>Twoja konfiguracja</h2><p class="muted">'+esc(product?.name||'Wybierz silnik, aby rozpocząć')+'</p><dl id="spec"></dl><div class="price" aria-live="polite"><small>Cena brutto</small><b id="price">—</b></div><p class="disclaimer" id="quote-status">Wybierz opcje, aby uzyskać wycenę.</p></section><section class="panel photo-panel"><img src="/manifold-workshop.webp" alt="Kolektor wykonany w warsztacie RPM Custom"><div class="image-note">Przykładowa realizacja RPM Custom</div></section></aside></div></div>';
 root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>go(+b.dataset.step));root.querySelectorAll('[data-sku]').forEach(b=>b.onclick=()=>chooseProduct(b.dataset.sku,b.dataset.engine));root.querySelectorAll('[data-field]').forEach(b=>b.onclick=()=>choose(b.dataset.field,b.dataset.value));
 document.getElementById('back').onclick=()=>go(step-1);const next=document.getElementById('next');if(next)next.onclick=()=>go(step+1);
 const qty=document.getElementById('egt-quantity');if(qty)qty.onchange=()=>choose('egt',qty.value);
 const egt=document.getElementById('egt-note');if(egt)egt.oninput=()=>{egtNote=egt.value;invalidate();updateQuote();};
 const f=document.getElementById('inquiry-form');if(f)f.onsubmit=submitInquiry;
 const cart=document.getElementById('cart');if(cart)cart.onclick=()=>purchase(false);const garage=document.getElementById('garage');if(garage)garage.onclick=()=>purchase(true);
 const restart=document.getElementById('restart');if(restart)restart.onclick=()=>location.assign('/konfigurator');
 paintQuote();
}
function rows(details){return details.map(d=>'<div><dt>'+esc(d.label)+'</dt><dd>'+esc(d.value)+'</dd></div>').join('');}
function paintQuote(){
 const price=document.getElementById('price');if(!price)return;
 price.textContent=quote?.price!=null?money(quote.price):'—';const mobilePrice=document.getElementById('mobile-price');if(mobilePrice)mobilePrice.textContent=price.textContent;
 const details=quote?.details||[];document.getElementById('spec').innerHTML=rows(details);
 document.getElementById('quote-status').textContent=quote?quote.status||(!quote.canOrder?'Wybierz pozostałe wymagane opcje.':'Cena z aktualnego katalogu RPM.'):(product?'Sprawdzam aktualną cenę…':'Wybierz silnik, aby uzyskać wycenę.');
 const review=document.getElementById('review');if(review)review.innerHTML=rows(details);
 const allowed=!!quote?.canOrder&&!quote.invalid&&fullyReady()&&!busy;
 for(const id of ['send','cart','garage']){const b=document.getElementById(id);if(b)b.disabled=!allowed||(id!=='send'&&quote.inquiryOnly);}
}
async function requestQuote(signal){const p=params();p.set('format','quote');const r=await fetch('/konfigurator?'+p,{cache:'no-store',signal});if(!r.ok)throw Error('Nie udało się pobrać aktualnej ceny. Spróbuj ponownie.');return r.json();}
async function updateQuote(){
 if(!product)return;controller?.abort();controller=new AbortController();const version=++revision;try{const q=await requestQuote(controller.signal);if(version!==revision)return;quote=q;paintQuote();}catch(e){if(version!==revision||e.name==='AbortError')return;quote=null;paintQuote();const status=document.getElementById('quote-status');if(status)status.textContent=e.message;}
}
function message(s){notice=s;const el=document.getElementById('message');if(el)el.textContent=s;}
async function submitInquiry(event){
 event.preventDefault();if(busy||!quote?.canOrder||!fullyReady())return;saveContact();busy=true;paintQuote();const original=quote;
 try{
  const fresh=await requestQuote();quote=fresh;if(!fresh.canOrder||fresh.price!==original.price||fresh.line?.key!==original.line?.key){message('Cena lub konfiguracja zmieniła się. Sprawdź ją ponownie.');return;}
  const body={selection:params().toString(),expectedPrice:fresh.price,...contact};const serialized=JSON.stringify(body);
  if(!attempt||attempt.body!==serialized)attempt={body:serialized,key:crypto.randomUUID()};
  const r=await fetch('/api/manifold-inquiries',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':attempt.key},body:serialized});const result=await r.json();if(!r.ok)throw Error(result.error||'Nie udało się wysłać zapytania.');
  completed=result.reference;contact={name:'',email:'',notes:'',consent:false};attempt=null;render();
 }catch(e){message(e.message||'Nie udało się wysłać zapytania.');}finally{busy=false;paintQuote();}
}
async function purchase(garage){
 if(busy||!quote?.canOrder||quote.inquiryOnly||!fullyReady())return;busy=true;paintQuote();const old=quote;
 try{const fresh=await requestQuote();quote=fresh;if(!fresh.canOrder||fresh.inquiryOnly||fresh.price!==old.price||fresh.line?.key!==old.line?.key){message('Cena, konfiguracja lub dostępność sklepu zmieniła się. Sprawdź ponownie.');return;}
 const line=fresh.line;if(garage){const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',line})});if(r.ok){location.assign('/account?tab=garage');return;}if(r.status!==401)throw Error('Nie udało się zapisać konfiguracji.');}
 const key=garage?'rpm-garage':'rpm-cart',raw=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(raw))throw Error('Nie udało się odczytać danych.');
 let lines=raw.filter(l=>l&&(garage||l.fmicSku||!(Number.isInteger(l.productId)&&l.productId>=1&&l.productId<=30)));
 const current=lines.find(l=>l.key===line.key);if(garage){lines=lines.filter(l=>l.key!==line.key);if(lines.length>=100)throw Error('Limit garażu: 100 pozycji.');lines.push(line);}else if(current){if(!Number.isSafeInteger(current.qty)||current.qty<1||current.qty>=50)throw Error('Maksymalnie 50 sztuk na pozycję.');lines=lines.map(l=>l.key===line.key?{...line,qty:current.qty+1}:l);}else{if(lines.length>=30)throw Error('Koszyk może zawierać maksymalnie 30 pozycji.');lines.push(line);}
 localStorage.setItem(key,JSON.stringify(lines));if(!garage)window.dispatchEvent(new Event('rpm-cart-change'));location.assign(garage?'/garage':'/koszyk');
 }catch(e){message(e.message);}finally{busy=false;paintQuote();}
}
render();updateQuote();
