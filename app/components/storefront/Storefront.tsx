'use client';
import CartLineList from './CartLineList';
import HomeSections from './HomeSections';
import StorefrontHeader from './StorefrontHeader';
import StorefrontFooter from './StorefrontFooter';
import {useCheckoutSubmission} from './hooks/useCheckoutSubmission';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import type {View} from '../../lib/storefront-config';
import {useShopCollections} from './hooks/useShopCollections';
import {productPath} from '../../lib/product-path';
import {cartReadiness,type CatalogState} from '../../lib/cart-readiness';
import {useCheckoutDetails} from './hooks/useCheckoutDetails';
import {useEffect,useMemo,useState} from 'react';
import dynamic from 'next/dynamic';
import {ShoppingCart,X,Warehouse,Check} from 'lucide-react';
import {money,type Product,type CartLine} from '../../data';
import {categoryPath} from '../../category-routing';
import {storefrontPath,storefrontLocation,pushStorefrontPath} from '../../lib/storefront-navigation';
import {useStorefrontMenu} from './hooks/useStorefrontMenu';
import {usePowerGuides} from './hooks/usePowerGuides';

// Load secondary storefront views only when the customer navigates to them.
const ViewLoading=()=> <main className="page" role="status" aria-live="polite">Ładowanie…</main>;
const FmicPreview=dynamic(()=>import('./FmicPreview'),{loading:ViewLoading});
const CartView=dynamic(()=>import('./CartView'),{loading:ViewLoading});
const CheckoutView=dynamic(()=>import('./CheckoutView'),{loading:ViewLoading});
const PowerGuidesView=dynamic(()=>import('./PowerGuidesView'),{loading:ViewLoading});

export default function Storefront(){
 const [globalFmicQuery,setGlobalFmicQuery]=useState('');
 const [fmicPath,setFmicPath]=useState('');
 const [products,setProducts]=useState<Product[]>([]);
 const [catalogState,setCatalogState]=useState<CatalogState>('loading');
 const [catalogRetry,setCatalogRetry]=useState(0);
 useEffect(()=>{const ctrl=new AbortController();setCatalogState('loading');fetch('/api/catalog',{cache:'no-store',signal:ctrl.signal}).then(async response=>{if(!response.ok)throw Error('catalog');const data=await response.json();if(!Array.isArray(data.products))throw Error('catalog');if(!ctrl.signal.aborted){setProducts(data.products);setCatalogState('ready')}}).catch(()=>{if(!ctrl.signal.aborted)setCatalogState('error')});return()=>ctrl.abort()},[catalogRetry]);
 const {lang,t,changeLang}=useStorefrontLanguage();

 const [view,setView]=useState<View>('home'),[query,setQuery]=useState(''),[toast,setToast]=useState('');
 const {mobileMenu,setMobileMenu,activeFmicRoot,setActiveFmicRoot,activeFmicSub,setActiveFmicSub,compactCategories,setFmicMenuOpen}=useStorefrontMenu(view);
 const {checkoutType,setCheckoutType,shippingMethod,setShippingMethod,shippingSettings,shippingSettingsReady,paymentSettings,paymentMethod,setPaymentMethod,phonePrefix,setPhonePrefix,phoneMenuOpen,setPhoneMenuOpen,companyName,setCompanyName,companyNip,setCompanyNip,companyAddress,setCompanyAddress,deliveryAddress,setDeliveryAddress,deliveryPostalCode,setDeliveryPostalCode,deliveryCity,setDeliveryCity,deliveryNotice,companyLookupBusy,companyLookupMessage,setCompanyLookupMessage,companyLookupState,setCompanyLookupState,copyCompanyAddress,lookupCompany}=useCheckoutDetails(t,view==='checkout');
 const {quoteState,retryQuote,cart,setCart,garage,setGarage,storageReady,linesTotal,count,changeQuantity,removeLine}=useShopCollections(products,view,setView);
 const ownSuggestions=useMemo(()=>products.map(p=>({id:String(p.id),name:p.name,sku:p.sku,price:p.price,image:p.images?.[0],keywords:[p.brand,p.engine,p.description].join(' ')})),[products]);
 const notify=(t:string)=>{setToast(t);window.setTimeout(()=>setToast(''),3200)};
 const {guideEngine,setGuideEngine,guideVersion,setGuideVersion,guideRange,setGuideRange,guideUsage,setGuideUsage,guideTier,setGuideTier,guideParts,guideOpenCategories,setGuideOpenCategories,guideCartSelection,guideConfigOpen,setGuideConfigOpen,guideConfigValues,setGuideConfigValues,guideConfigError,setGuideConfigError,guideDiscount,guideDataError,matchedGuideParts,updateGuideSelection,selectedGuideProducts,guideCartTotal,guideEligibleProducts,guideConfigItems,guideConfigGroups,guideConfigKey,confirmGuideCart,addGuideProductsToCart,exportGuidePdf,resetGuide}=usePowerGuides({enabled:view==='guides',products,storageReady,setCart,onCart:()=>navigate('cart'),notify});
 const resetSearch=()=>{setQuery('');setGlobalFmicQuery('')};
  const navigate=(v:View)=>{if(v!=='product')resetSearch();if(view==='guides'&&v!=='guides')resetGuide();setView(v);setMobileMenu(false);setFmicMenuOpen(false);if(typeof window!=='undefined'){const path=storefrontPath(v);if(path){setFmicPath(path);pushStorefrontPath(path)}}window.scrollTo({top:0,behavior:'smooth'})};
 const openCatalogPath=(names:string[])=>{resetSearch();setView('catalog');setMobileMenu(false);setActiveFmicRoot(null);setActiveFmicSub(null);setFmicMenuOpen(false);const path=categoryPath(names);setFmicPath(path);pushStorefrontPath(path);window.scrollTo({top:0,behavior:'smooth'})};
 useEffect(()=>{
  const syncLocation=()=>{
   const {pathname,search}=window.location;
   const location=storefrontLocation(pathname,search);
   setFmicPath(pathname);
   setQuery(location.query);
   setGlobalFmicQuery(location.query);
   if(location.view)setView(location.view);
  };
  syncLocation();
  window.addEventListener('popstate',syncLocation);
  return()=>window.removeEventListener('popstate',syncLocation);
 },[]);
 useEffect(()=>{if(new URLSearchParams(window.location.search).get('power-guides')==='1')setView('guides')},[]);
 useEffect(()=>{const id=Number(new URLSearchParams(window.location.search).get('product'));if(!Number.isSafeInteger(id)||id<=0)return;const found=products.find(p=>p.id===id);if(found)window.location.replace(productPath(found.name,found.sku));},[products]);
 const openProduct=(p:Product)=>{window.location.assign(productPath(p.name,p.sku))};
 const cartList=(lines:CartLine[],editable:boolean)=><CartLineList lines={lines} editable={editable} products={products} onQuantityChange={changeQuantity} onRemove={removeLine}/>;
 const {checkoutDone,receipt,orderBusy,orderError,handleCheckoutSubmit,resetCheckout}=useCheckoutSubmission({cart,lang,phonePrefix,shippingMethod,paymentMethod,shippingSettingsReady,clearCart:()=>setCart([]),t});
 return <><StorefrontHeader
 compactCategories={compactCategories} lang={lang} query={query} count={count}
 fmicPreview ownSuggestions={ownSuggestions} onOwnSuggestion={id=>{const p=products.find(p=>String(p.id)===id);if(p)openProduct(p)}}
 onQuery={setQuery} onClearSearch={()=>{resetSearch();if(view==='catalog'){const url=new URL(window.location.href);url.searchParams.delete('q');url.searchParams.delete('sku');window.history.pushState({},'',url.pathname+url.search)}}} onHome={()=>navigate('home')}
 onSearchSubmit={()=>{
  const term=query.trim();
  setGlobalFmicQuery(term);setFmicPath('/sklep');setView('catalog');setMobileMenu(false);setFmicMenuOpen(false);
  window.history.pushState({},'','/sklep?'+new URLSearchParams({q:term}));
  window.scrollTo({top:0});
 }}
 onLanguageChange={changeLang} onGarage={()=>navigate('garage')} onCart={()=>navigate('cart')}
 mobileMenu={mobileMenu} setMobileMenu={setMobileMenu}
 activeFmicRoot={activeFmicRoot} setActiveFmicRoot={setActiveFmicRoot}
 activeFmicSub={activeFmicSub} setActiveFmicSub={setActiveFmicSub}
 onOpenCatalogPath={openCatalogPath}
 onMotoLab={()=>window.location.assign('/#rpm-motolab')}
/>

 {view==='home'&&<HomeSections
    lang={lang}
    products={products}
    onCategory={()=>navigate('catalog')}
    onSelectGuideEngine={(engineId)=>{setGuideEngine(engineId);navigate('guides')}}
    onOpenGuides={()=>navigate('guides')}
    onOpenGarage={()=>navigate('garage')}
    translate={t}
 />}
 {view==='guides'&&<PowerGuidesView
 products={products}
 guideEngine={guideEngine} setGuideEngine={setGuideEngine}
 guideVersion={guideVersion} setGuideVersion={setGuideVersion}
 guideRange={guideRange} setGuideRange={setGuideRange}
 guideUsage={guideUsage} setGuideUsage={setGuideUsage}
 guideTier={guideTier} setGuideTier={setGuideTier}
 guideParts={guideParts} matchedGuideParts={matchedGuideParts}
 guideOpenCategories={guideOpenCategories} setGuideOpenCategories={setGuideOpenCategories}
 guideDiscount={guideDiscount} guideCartSelection={guideCartSelection}
 updateGuideSelection={updateGuideSelection}
 selectedGuideProducts={selectedGuideProducts} guideCartTotal={guideCartTotal}
 guideEligibleProducts={guideEligibleProducts} addGuideProductsToCart={addGuideProductsToCart}
 guideConfigOpen={guideConfigOpen} storageReady={storageReady} setGuideConfigOpen={setGuideConfigOpen}
 guideConfigItems={guideConfigItems} guideConfigGroups={guideConfigGroups}
 guideConfigKey={guideConfigKey} guideConfigValues={guideConfigValues}
 setGuideConfigValues={setGuideConfigValues} guideConfigError={guideConfigError}
 setGuideConfigError={setGuideConfigError} confirmGuideCart={confirmGuideCart}
 guideDataError={guideDataError} exportGuidePdf={exportGuidePdf}
 onBackHome={()=>navigate('home')}
/>}
 {view==='catalog'&&<main className="page rpm-shop-page"><FmicPreview key={globalFmicQuery} pathname={fmicPath} lang={lang} sort="featured" globalQuery={globalFmicQuery} onCategorySelect={(path,term)=>{setFmicPath(path);setQuery(term);setGlobalFmicQuery(term);window.history.pushState({},'',path+'?'+new URLSearchParams({fmicPreview:'1',q:term}));}}/></main>}
 {view==='cart'&&<CartView
 cart={cart} products={products} count={count} total={linesTotal(cart)} t={t} quoteState={quoteState} catalogState={catalogState} onRetryQuote={retryQuote} onRetryCatalog={()=>setCatalogRetry(v=>v+1)}
 onBrowseCatalog={()=>navigate('catalog')} onCheckout={()=>{if(cartReadiness(cart,products,catalogState,quoteState).canCheckout)navigate('checkout')}}
 onQuantityChange={changeQuantity}
 onRemove={removeLine}
/>}
 {view==='checkout'&&cart.some(l=>l.fmicSku)&&<main className="page narrow"><h1>{t('Zakup online jeszcze niedostępny')}</h1><button className="primary" onClick={()=>navigate('cart')}>{t('Wróć do koszyka')}</button></main>}
 {view==='checkout'&&!cart.some(l=>l.fmicSku)&&<CheckoutView
  t={t} lang={lang}
  cart={cart} products={products} cartTotal={linesTotal(cart)}
  checkoutDone={checkoutDone} receipt={receipt}
  onBackToCart={()=>navigate('cart')}
  onBackToStore={()=>{resetCheckout();navigate('home')}}
  onSubmit={handleCheckoutSubmit}
  checkoutType={checkoutType} setCheckoutType={setCheckoutType}
  companyNip={companyNip} setCompanyNip={setCompanyNip}
  companyName={companyName} setCompanyName={setCompanyName}
  companyAddress={companyAddress} setCompanyAddress={setCompanyAddress}
  companyLookupMessage={companyLookupMessage} setCompanyLookupMessage={setCompanyLookupMessage}
  companyLookupState={companyLookupState} setCompanyLookupState={setCompanyLookupState}
  companyLookupBusy={companyLookupBusy} lookupCompany={lookupCompany}
  copyCompanyAddress={copyCompanyAddress}
  phonePrefix={phonePrefix} setPhonePrefix={setPhonePrefix}
  phoneMenuOpen={phoneMenuOpen} setPhoneMenuOpen={setPhoneMenuOpen}
  deliveryNotice={deliveryNotice} deliveryAddress={deliveryAddress} setDeliveryAddress={setDeliveryAddress}
  deliveryPostalCode={deliveryPostalCode} setDeliveryPostalCode={setDeliveryPostalCode}
  deliveryCity={deliveryCity} setDeliveryCity={setDeliveryCity}
  shippingMethod={shippingMethod} setShippingMethod={setShippingMethod}
  shippingSettings={shippingSettings} shippingSettingsReady={shippingSettingsReady}
  paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod} paymentSettings={paymentSettings}
  orderBusy={orderBusy} orderError={orderError}
/>}
 {view==='garage'&&<main className="page narrow"><div className="page-heading"><span className="eyebrow">RPM CUSTOM / PROJECT SPACE</span><h1>RPM GARAGE <em>LITE</em></h1><p>{t("Zapisane części w tej przeglądarce. Lista prac, wyceny i konta użytkowników pojawią się w kolejnych wersjach.")}</p></div>{garage.length?<>{cartList(garage,false)}<div className="summary"><span>{t("Wartość zapisanych części")}</span><strong>{money(linesTotal(garage))}</strong><button className="outline" onClick={()=>{setGarage([]);notify('Wyczyszczono Garage Lite')}}>{t("Wyczyść Garage")}</button></div></>:<div className="empty"><Warehouse size={48}/><h2>{t("Twój garaż jest pusty")}</h2><p>{t("Otwórz kartę produktu i wybierz „Zapisz w RPM Garage Lite”.")}</p><button className="primary" onClick={()=>navigate('catalog')}>{t("Przejdź do sklepu")}</button></div>}</main>}
 <StorefrontFooter lang={lang}/>{toast&&<div className="rpm-toast-overlay" role="status" aria-live="polite"><div className="rpm-toast-card"><div className="rpm-toast-icon"><Check size={30}/></div><strong>{toast==='Dodano do koszyka'?'Produkt dodany do koszyka!':toast}</strong><span>{toast==='Dodano do koszyka'?'Możesz kontynuować zakupy lub przejść do koszyka.':'Operacja zakończona pomyślnie.'}</span>{toast==='Dodano do koszyka'&&<button type="button" className="primary" onClick={()=>{setToast('');navigate('cart')}}><ShoppingCart size={18}/> Przejdź do koszyka</button>}<button type="button" className="rpm-toast-close" onClick={()=>setToast('')} aria-label="Zamknij komunikat"><X size={20}/></button></div></div>}</>}
