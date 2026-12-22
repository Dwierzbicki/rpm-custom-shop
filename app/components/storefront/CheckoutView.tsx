'use client';
import '../../styles/checkout-local.css';
import {useEffect,useRef,useState,type Dispatch,type FormEventHandler,type SetStateAction} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronRight,Copy,CreditCard,PackageCheck,Info} from 'lucide-react';
import {money} from '../../data';
import type {Product,CartLine} from '../../data';
import {availablePaymentMethods} from '../../lib/payment-settings';
import type {PaymentMethod,PaymentSettings} from '../../lib/payment-settings';
import {shippingQuote} from '../../lib/shipping';
import type {ShippingMethod,ShippingSettings} from '../../lib/shipping';
import {phonePrefixes} from '../../lib/storefront-config';

export type OrderReceipt={
 orderId:string;
 total:number;
 subtotal:number;
 shipping:{cost:number};
 items:{name:string;qty:number;unitPrice:number;sku?:string;options?:Record<string,string>}[];
 payment:{method:PaymentMethod;status:string};
 paymentInstructions:{recipient:string;account:string;instructions:string;title:string}|null;
 requestOnly?:boolean;
};

function ReceiptCopy({value,label,lang}:{value:string;label:string;lang:'pl'|'en'}){
 const [state,setState]=useState<'idle'|'copied'|'error'>('idle');
 const input=useRef<HTMLInputElement>(null);
 async function copy(){
  try{await navigator.clipboard.writeText(value);setState('copied')}
  catch{input.current?.focus();input.current?.select();setState('error')}
 }
 return <div className="rpm-receipt-copy"><input ref={input} readOnly value={value} aria-label={label}/><button type="button" className="outline" aria-label={label} onClick={()=>void copy()}>{state==='copied'?<Check size={17}/>:<Copy size={17}/>}<span>{state==='copied'?(lang==='en'?'Copied':'Skopiowano'):(lang==='en'?'Copy':'Kopiuj')}</span></button><span className="rpm-receipt-copy-status" role="status">{state==='copied'?(lang==='en'?'Copied to clipboard':'Skopiowano do schowka'):state==='error'?(lang==='en'?'Text selected. Copy it manually.':'Tekst zaznaczony. Skopiuj go ręcznie.') :''}</span></div>
}

type Props={
 t:(label:string)=>string;
 lang:'pl'|'en';
 cart:CartLine[];
 products:Product[];
 cartTotal:number;
 checkoutDone:boolean;
 receipt:OrderReceipt|null;
 onBackToCart:()=>void;
 onBackToStore:()=>void;
 onSubmit:FormEventHandler<HTMLFormElement>;
 checkoutType:'private'|'company';
 setCheckoutType:Dispatch<SetStateAction<'private'|'company'>>;
 companyNip:string;
 setCompanyNip:Dispatch<SetStateAction<string>>;
 companyName:string;
 setCompanyName:Dispatch<SetStateAction<string>>;
 companyAddress:string;
 setCompanyAddress:Dispatch<SetStateAction<string>>;
 companyLookupMessage:string;
 setCompanyLookupMessage:Dispatch<SetStateAction<string>>;
 companyLookupState:'success'|'error'|null;
 setCompanyLookupState:Dispatch<SetStateAction<'success'|'error'|null>>;
 companyLookupBusy:boolean;
 lookupCompany:()=>void;
 copyCompanyAddress:()=>void;
 phonePrefix:string;
 setPhonePrefix:Dispatch<SetStateAction<string>>;
 phoneMenuOpen:boolean;
 setPhoneMenuOpen:Dispatch<SetStateAction<boolean>>;
 deliveryNotice:string;
 deliveryAddress:string;
 setDeliveryAddress:Dispatch<SetStateAction<string>>;
 deliveryPostalCode:string;
 setDeliveryPostalCode:Dispatch<SetStateAction<string>>;
 deliveryCity:string;
 setDeliveryCity:Dispatch<SetStateAction<string>>;
 shippingMethod:ShippingMethod;
 setShippingMethod:Dispatch<SetStateAction<ShippingMethod>>;
 shippingSettings:ShippingSettings;
 shippingSettingsReady:boolean;
 paymentMethod:PaymentMethod;
 setPaymentMethod:Dispatch<SetStateAction<PaymentMethod>>;
 paymentSettings:PaymentSettings;
 orderBusy:boolean;
 orderError:string;
 checkoutReady:boolean;
 reviewRequired:boolean;
};

/**
 * Presentation-only checkout. The Shop controller still owns customer fields,
 * submission, request idempotency and navigation.
 */
export default function CheckoutView({t,lang,cart,products,cartTotal,checkoutDone,receipt,
 onBackToCart,onBackToStore,onSubmit,
 checkoutType,setCheckoutType,companyNip,setCompanyNip,companyName,setCompanyName,
 companyAddress,setCompanyAddress,companyLookupMessage,setCompanyLookupMessage,
 companyLookupState,setCompanyLookupState,companyLookupBusy,lookupCompany,copyCompanyAddress,
 phonePrefix,setPhonePrefix,phoneMenuOpen,setPhoneMenuOpen,
 deliveryNotice,deliveryAddress,setDeliveryAddress,deliveryPostalCode,setDeliveryPostalCode,
 deliveryCity,setDeliveryCity,
 shippingMethod,setShippingMethod,shippingSettings,shippingSettingsReady,
 paymentMethod,setPaymentMethod,paymentSettings,orderBusy,orderError,checkoutReady,reviewRequired}:Props){
 const confirmationTitle=useRef<HTMLHeadingElement>(null),checkoutForm=useRef<HTMLFormElement>(null);
 const [savedProfile,setSavedProfile]=useState<{email:string;name:string;profile:Record<string,string>}|null>(null);
 useEffect(()=>{const c=new AbortController();fetch('/api/account?view=checkout',{cache:'no-store',signal:c.signal}).then(r=>r.ok?r.json():null).then(d=>{if(d?.user&&!c.signal.aborted)setSavedProfile({email:d.user.email,name:d.user.display_name,profile:d.profile??{}})}).catch(()=>{});return()=>c.abort()},[]);
 function fillProfile(){if(!savedProfile||!checkoutForm.current)return;const p=savedProfile.profile;const put=(key:string,value:string)=>{const el=checkoutForm.current?.elements.namedItem(key);if(el instanceof HTMLInputElement&&!el.value&&value)el.value=value};put('name',savedProfile.name);put('email',savedProfile.email);if(!deliveryAddress&&p.address)setDeliveryAddress(p.address);if(!deliveryPostalCode&&p.postalCode)setDeliveryPostalCode(p.postalCode);if(!deliveryCity&&p.city)setDeliveryCity(p.city);if(checkoutType==='company'){if(!companyName&&p.company)setCompanyName(p.company);if(!companyNip&&p.nip)setCompanyNip(p.nip)}const phone=p.phone?.match(/^(\+[0-9]{1,3}) ([0-9 ()-]{6,24})$/);const field=checkoutForm.current.elements.namedItem('phone');if(phone&&field instanceof HTMLInputElement&&!field.value&&phonePrefixes.some(([,code])=>code===phone[1])){setPhonePrefix(phone[1]);field.value=phone[2]}}

 useEffect(()=>{
  if(!checkoutDone||!receipt)return;
  confirmationTitle.current?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
 },[checkoutDone,receipt]);
 return (
  <main className={"page rpm-checkout-page rpm-purchase-page"+(checkoutDone&&receipt?" rpm-receipt-page":"")}>{!(checkoutDone&&receipt)&&<><button type="button" className="rpm-purchase-back" onClick={onBackToCart}><ArrowLeft size={17} aria-hidden="true"/>{t("Wróć do koszyka")}</button><div className="page-heading rpm-purchase-heading"><h1>{t("Zamówienie")}</h1><p>{lang==='en'?'Send a non-binding request. No payment is due until the final terms are agreed.':'Wyślij niewiążące zgłoszenie. Płatność nastąpi dopiero po uzgodnieniu warunków realizacji.'}</p></div></>}{checkoutDone&&receipt?<div className="rpm-order-confirmation">
   <header className="rpm-confirmation-heading">
    <div className="rpm-receipt-check"><Check size={28} aria-hidden="true"/></div>
    <div className="rpm-receipt-heading-text"><span className="eyebrow">{t("RPM CUSTOM / POTWIERDZENIE")}</span><h2 ref={confirmationTitle} tabIndex={-1}>{receipt.requestOnly?(lang==='en'?'Request received!':'Zgłoszenie zostało zapisane!'):t("Zamówienie zostało zapisane!")}</h2><p>{receipt.requestOnly?(lang==='en'?'This request is not binding. We will confirm availability, price and fulfilment before payment.':'Zgłoszenie jest niewiążące. Potwierdzimy dostępność, cenę i warunki realizacji przed płatnością.'):t("Otrzymaliśmy Twoje zgłoszenie. Skontaktujemy się w sprawie realizacji i dostępności produktów.")}</p></div>
    <div className="rpm-receipt-id"><span>{t("Numer zamówienia: ")}</span><strong>#{receipt.orderId}</strong></div>
   </header>
   <div className="rpm-confirmation-grid">
    <section className="rpm-settings-card rpm-purchase-panel rpm-receipt-summary"><h3><PackageCheck size={21} aria-hidden="true"/>{t("Podsumowanie zamówienia")}</h3>
     <div className="rpm-receipt-items">{receipt.items.map((item,index)=><article className="rpm-receipt-item" key={index}><div className="rpm-receipt-item-title"><div><strong>{item.name}</strong>{item.sku&&<small>SKU: {item.sku}</small>}<small>{item.qty} × {money(item.unitPrice)}</small></div><strong>{money(item.unitPrice*item.qty)}</strong></div>{item.options&&Object.keys(item.options).length>0&&<dl className="rpm-receipt-options">{Object.entries(item.options).sort(([a],[b])=>{const order=["Silnik","Nadwozie","Flansza turbosprężarki","Średnica WG","Wastegate","EGT","Miejsce montażu EGT","Izolacja termiczna"];const rank=(k:string)=>order.includes(k)?order.indexOf(k):99;return rank(a)-rank(b)}).map(([key,value])=><div key={key} className={key==="EGT"||key==="Miejsce montażu EGT"?"rpm-receipt-option-wide":undefined}><dt>{t(key)}</dt><dd>{value}</dd></div>)}</dl>}</article>)}</div>
     <div className="rpm-receipt-totals"><div className="rpm-checkout-total"><span>{t("Produkty")}</span><strong>{money(receipt.subtotal)}</strong></div><div className="rpm-checkout-total"><span>{t("Dostawa")}</span><strong>{money(receipt.shipping.cost)}</strong></div><div className="rpm-checkout-total rpm-receipt-grand-total"><span>{t("Łącznie")}<small>{lang==='en'?'Gross amount':'Kwota brutto'}</small></span><strong>{money(receipt.total)}</strong></div></div>
    </section>
    <section className="rpm-settings-card rpm-purchase-panel rpm-receipt-payment"><h3><CreditCard size={21} aria-hidden="true"/>{receipt.payment.method==='bank_transfer'?t("Przelew tradycyjny"):t("Co dalej?")}</h3>
     {receipt.requestOnly?<p>{lang==='en'?'Please do not pay yet. We will contact you to agree the final terms and provide payment details.':'Nie dokonuj jeszcze płatności. Skontaktujemy się, aby uzgodnić warunki i przekazać dane do płatności.'}</p>:receipt.payment.method==='bank_transfer'&&receipt.paymentInstructions?<><p className="rpm-receipt-intro">{t("Wykonaj przelew tradycyjny na poniższe dane. Płatność nie jest pobierana automatycznie.")}</p><div className="rpm-receipt-amount"><span>{t("Kwota przelewu")}</span><strong>{money(receipt.total)}</strong><ReceiptCopy key={receipt.orderId+'-amount'} value={receipt.total.toFixed(2).replace('.',lang==='en'?'.':',')} label={lang==='en'?'Copy amount':'Kopiuj kwotę'} lang={lang}/></div>
     <div className="rpm-confirmation-detail"><span>{t("Odbiorca")}</span><strong>{receipt.paymentInstructions.recipient}</strong></div><div className="rpm-confirmation-detail"><span>{t("Numer konta / IBAN")}</span><ReceiptCopy key={receipt.orderId+'-account'} value={receipt.paymentInstructions.account} label={t("Kopiuj numer konta")} lang={lang}/></div><div className="rpm-confirmation-detail"><span>{t("Tytuł przelewu")}</span><ReceiptCopy key={receipt.orderId+'-reference'} value={receipt.paymentInstructions.title} label={t("Kopiuj tytuł")} lang={lang}/></div>{receipt.paymentInstructions.instructions&&<div className="rpm-receipt-instructions"><strong>{lang==='en'?'Payment information':'Informacje dotyczące płatności'}</strong><p>{receipt.paymentInstructions.instructions}</p></div>}</>:receipt.payment.method==='bank_transfer'?<p>{lang==='en'?'Contact us to confirm the transfer details.':'Skontaktuj się z nami, aby potwierdzić dane przelewu.'}</p>:<p>{t("Wybrano płatność przy odbiorze osobistym. Termin i miejsce odbioru potwierdzimy po kontakcie.")}</p>}
     <div className="rpm-receipt-info"><Info size={18} aria-hidden="true"/><p>{lang==='en'?'Keep your request number. If you have not received a confirmation email, contact info@rpmcustom.pl.':'Zapisz numer zgłoszenia. Jeśli nie otrzymasz potwierdzenia e-mail, skontaktuj się z info@rpmcustom.pl.'}</p></div>
    </section>
   </div>
   <div className="rpm-receipt-footer"><button type="button" className="primary" onClick={onBackToStore}>{t("Wróć do sklepu")} <ArrowRight size={18}/></button></div>
  </div>:<form ref={checkoutForm} className="checkout-form rpm-checkout-pro" onSubmit={onSubmit}>{savedProfile&&<input type="hidden" name="expectedAccountEmail" value={savedProfile.email}/>}<div className="rpm-checkout-grid"><div className="rpm-checkout-fields"><section className="rpm-checkout-section rpm-purchase-panel"><h2>{t("Dane kupującego")}</h2>{savedProfile&&<button type="button" className="outline" onClick={fillProfile}>{lang==="en"?"Fill empty fields from My RPM":"Uzupełnij puste pola danymi z My RPM"}</button>}<fieldset className="rpm-checkout-customer-type"><legend>{t("Rodzaj klienta")}</legend><div className="rpm-checkout-customer-options"><label className={checkoutType==='private'?'is-selected':''}><input type="radio" name="type" value="private" checked={checkoutType==='private'} onChange={()=>setCheckoutType('private')}/><span>{t("Osoba fizyczna (OF)")}</span></label><label className={checkoutType==='company'?'is-selected':''}><input type="radio" name="type" value="company" checked={checkoutType==='company'} onChange={()=>setCheckoutType('company')}/><span>{t("Firma")}</span></label></div></fieldset>{checkoutType==='company'&&<div className="rpm-company-lookup"><div className="rpm-company-nip-row"><label>{t("NIP firmy")}<input name="nip" required inputMode="numeric" pattern="[0-9]{10}" title={t("10 cyfr bez spacji")} placeholder="1234567890" value={companyNip} onChange={e=>{setCompanyNip(e.target.value.replace(/[^0-9]/g,'').slice(0,10));setCompanyLookupMessage('');setCompanyLookupState(null);setCompanyAddress('')}}/></label><button type="button" className="rpm-company-fetch" disabled={companyLookupBusy||companyNip.length!==10} onClick={lookupCompany}>{companyLookupBusy?t('Pobieranie...'):t('Pobierz dane firmy')}</button></div><label>{t("Nazwa firmy")}<input name="company" required maxLength={160} placeholder={t("Nazwa firmy")} value={companyName} onChange={e=>setCompanyName(e.target.value)}/></label>{companyLookupMessage&&<div className={"rpm-company-lookup-alert "+(companyLookupState==="success"?"is-success":"is-error")} role={companyLookupState==="error"?"alert":"status"}><span className="rpm-company-lookup-alert-icon" aria-hidden="true">{companyLookupState==="success"?"✓":"!"}</span><div><strong>{companyLookupState==="success"?t('Dane firmy zostały pobrane'):t('Nie udało się pobrać danych')}</strong><p>{companyLookupMessage}</p></div></div>}{companyAddress&&<div className="rpm-company-address"><strong>{t("Adres rejestrowy:")}</strong> {companyAddress}<div className="rpm-company-copy"><span>{t("Wysłać zamówienie pod ten sam adres?")}</span><button type="button" onClick={copyCompanyAddress}>{t("Tak, uzupełnij adres dostawy")}</button></div></div>}</div>}<div className="rpm-checkout-pair"><label>{t("Imię i nazwisko")}<input name="name" required maxLength={120} autoComplete="name" placeholder="Jan Kowalski"/></label><label>{t("Telefon kontaktowy")}<span className="rpm-phone-field"><div className="rpm-phone-country" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setPhoneMenuOpen(false)}}><button type="button" className="rpm-phone-country-trigger" aria-label={lang==="en"?"Country calling code":"Numer kierunkowy kraju"} aria-expanded={phoneMenuOpen} onClick={()=>setPhoneMenuOpen(v=>!v)}>{(()=>{const country=phonePrefixes.find(([,code])=>code===phonePrefix)?.[0]??'PL';return <><span>{country} ({phonePrefix})</span></>})()}<ChevronRight className={phoneMenuOpen?'rpm-phone-chevron is-open':'rpm-phone-chevron'} size={15}/></button>{phoneMenuOpen&&<div className="rpm-phone-country-menu" role="listbox" aria-label={lang==="en"?"Select country":"Wybierz kraj"}>{phonePrefixes.map(([country,code])=><button type="button" role="option" aria-selected={phonePrefix===code} key={country} onClick={()=>{setPhonePrefix(code);setPhoneMenuOpen(false)}}><span>{country} ({code})</span></button>)}</div>}</div><input name="phone" required type="tel" inputMode="tel" maxLength={24} autoComplete="tel-national" placeholder={lang==="en"?"500 600 700":"500 600 700"} pattern="[0-9 ()-]{6,24}" title={lang==="en"?"Enter a phone number without the country code":"Wpisz numer telefonu bez numeru kierunkowego"}/></span></label></div><label>{t("Adres e-mail")}<input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="jan@example.com"/></label></section><section className="rpm-checkout-section rpm-purchase-panel"><h2>{t("Adres dostawy")}</h2>{deliveryNotice&&<p className="rpm-company-message" role="status">{deliveryNotice}</p>}<label>{t("Ulica i numer domu / lokalu")}<input name="address" required maxLength={240} autoComplete="street-address" placeholder="Warsztatowa 12/3" value={deliveryAddress} onChange={e=>setDeliveryAddress(e.target.value)}/></label><div className="rpm-checkout-pair"><label>{t("Kod pocztowy")}<input name="postalCode" required placeholder="00-000" pattern="[0-9]{2}-[0-9]{3}" autoComplete="postal-code" value={deliveryPostalCode} onChange={e=>setDeliveryPostalCode(e.target.value)}/></label><label>{t("Miasto")}<input name="city" required maxLength={120} autoComplete="address-level2" placeholder="Warszawa" value={deliveryCity} onChange={e=>setDeliveryCity(e.target.value)}/></label></div></section><section className="rpm-checkout-section rpm-purchase-panel"><h2>{t("Sposób dostawy")}</h2><fieldset className="rpm-checkout-customer-type"><legend>{t("Wybierz sposób odbioru zamówienia")}</legend><div className="rpm-checkout-customer-options">{shippingSettings.courierEnabled&&<label className={shippingMethod==='courier'?'is-selected':''}><input type="radio" name="shippingMethod" value="courier" disabled={!shippingSettingsReady||!availablePaymentMethods(paymentSettings,'courier').length} checked={shippingMethod==='courier'} onChange={()=>setShippingMethod('courier')}/><span>{lang==="en"?"Courier":"Kurier"} — {" "+money(shippingSettings.courierPrice)+(lang==="en"?" (free from ":" (gratis od ")+money(shippingSettings.freeShippingFrom)+")"}</span></label>}{shippingSettings.pickupEnabled&&<label className={shippingMethod==='pickup'?'is-selected':''}><input type="radio" name="shippingMethod" value="pickup" disabled={!shippingSettingsReady||!availablePaymentMethods(paymentSettings,'pickup').length} checked={shippingMethod==='pickup'} onChange={()=>setShippingMethod('pickup')}/><span>{t("Odbiór osobisty — 0 zł")}</span></label>}</div></fieldset>{shippingSettingsReady&&shippingSettings.courierEnabled&&!availablePaymentMethods(paymentSettings,'courier').length&&<p role="status" className="rpm-shipping-note">{lang==='en'?'Courier delivery is temporarily unavailable because no payment method is available for shipping.':'Dostawa kurierem jest chwilowo niedostępna z powodu braku aktywnej metody płatności dla wysyłki.'}</p>}<p className="rpm-shipping-note">{!availablePaymentMethods(paymentSettings,shippingMethod).length?null:shippingMethod==='pickup'?t('Termin i miejsce odbioru ustalimy po przyjęciu zgłoszenia.'):(lang==='en'?'Flat shipping rate: ':'Stała cena dostawy: ')+money(shippingSettings.courierPrice)+(lang==='en'?'. Free shipping from ':'. Darmowa dostawa od ')+money(shippingSettings.freeShippingFrom)+(lang==='en'?' in products.':' wartości produktów.')}</p></section><section className="rpm-checkout-section rpm-purchase-panel"><h2>{t("Metoda płatności")}</h2><fieldset className="rpm-checkout-customer-type"><legend>{t("Wybierz sposób płatności")}</legend><div className="rpm-checkout-customer-options">{availablePaymentMethods(paymentSettings,shippingMethod).map(method=><label key={method} className={paymentMethod===method?'is-selected':''}><input type="radio" name="paymentMethod" value={method} checked={paymentMethod===method} onChange={()=>setPaymentMethod(method)}/><span>{method==='bank_transfer'?t('Przelew tradycyjny'):t('Płatność przy odbiorze osobistym')}</span></label>)}</div></fieldset>{!availablePaymentMethods(paymentSettings,shippingMethod).length&&<p role="alert" className="rpm-settings-error">{t("Brak dostępnych metod płatności dla wybranej dostawy. Skontaktuj się ze sklepem.")}</p>}{paymentMethod==='bank_transfer'&&paymentSettings.bankTransferEnabled&&<p className="rpm-shipping-note">{lang==='en'?'Transfer details will be provided after confirmation of the final terms.':'Dane do przelewu otrzymasz po potwierdzeniu warunków realizacji.'}</p>}</section><section className="rpm-checkout-section rpm-purchase-panel"><h2>{t("Informacje dodatkowe")}</h2><label>{t("Uwagi do zamówienia (opcjonalnie)")}<textarea name="notes" rows={4} maxLength={1000} placeholder={t("Np. szczegóły projektu, preferowany termin kontaktu...")}/></label></section></div><aside className="rpm-checkout-aside rpm-purchase-panel rpm-purchase-summary" aria-labelledby="rpm-checkout-summary-title"><h2 id="rpm-checkout-summary-title">{t("Twoje zamówienie")}</h2>{cart.map(l=>{const p=products.find(x=>x.id===l.productId);return <div key={l.key} className="rpm-checkout-item"><span>{p?.name??t("Produkt")} <small>× {l.qty}</small>{l.options&&Object.keys(l.options).length>0&&<span className="rpm-checkout-line-options">{Object.entries(l.options).map(([key,value])=><small key={key}>{t(key)}: {t(value)}</small>)}</span>}</span><strong>{money((l.unitPrice??p?.price??0)*l.qty)}</strong></div>})}<div className="rpm-checkout-total"><span>{t("Wartość produktów")}</span><strong>{money(cartTotal)}</strong></div><div className="rpm-checkout-total"><span>{t("Dostawa")}</span><strong>{money(shippingQuote(shippingMethod,cartTotal,shippingSettings).cost)}</strong></div><div className="rpm-checkout-total rpm-checkout-grand-total"><span>{t("Razem")}</span><strong>{money(cartTotal+shippingQuote(shippingMethod,cartTotal,shippingSettings).cost)}</strong></div><p>{shippingMethod==='pickup'?t("Odbiór osobisty bez opłaty za dostawę."):t("Koszt dostawy jest uwzględniony w podsumowaniu.")} {t("Płatność nie jest pobierana online.")}</p>
<div className="rpm-checkout-actions"><label className="rpm-checkout-consent rpm-checkout-consent-footer"><input type="checkbox" name="requestConfirmed" value="yes" required/><span>{lang==='en'?'I confirm my details and request contact about this non-binding request.':'Potwierdzam dane i proszę o kontakt w sprawie niewiążącego zgłoszenia.'} <a href="/informacje#zamowienia" target="_blank" rel="noopener noreferrer">{lang==='en'?'How requests work':'Zasady zgłoszeń'}</a> · <a href="/informacje#dane-osobowe" target="_blank" rel="noopener noreferrer">{lang==='en'?'Personal data':'Dane osobowe'}</a></span></label>{!checkoutReady&&!checkoutDone&&<div role="status" className="rpm-checkout-order-error">{reviewRequired?(lang==='en'?'Prices or options require review. Return to your cart.':'Ceny lub konfiguracje wymagają sprawdzenia. Wróć do koszyka.'):(lang==='en'?'Checking cart availability.':'Sprawdzanie dostępności koszyka.')} <button type="button" className="outline" onClick={onBackToCart}>{t('Wróć do koszyka')}</button></div>}{orderError&&<p role="alert" className="rpm-checkout-order-error">{orderError}</p>}<button type="submit" className="primary" disabled={!checkoutReady||!cart.length||orderBusy||!shippingSettingsReady||!availablePaymentMethods(paymentSettings,shippingMethod).includes(paymentMethod)}>{orderBusy?t('Zapisywanie...'):!shippingSettingsReady?t('Ładowanie ustawień dostawy...'):t('Wyślij zgłoszenie zamówienia')}</button></div></aside></div></form>}</main>
 );
}
