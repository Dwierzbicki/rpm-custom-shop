import {GET as legacyQuote} from '../konfigurator-kolektora/route';
import {publishedManifolds,publicManifoldModel} from '../lib/manifold-v2-catalog';
import {availabilityEnabled} from '../lib/shop-availability';
import {publicShopAvailability} from '../lib/shop-availability-db';
import {closedShopResponse} from '../lib/shop-closed-page';
import {seoEnabled} from '../lib/seo-policy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 if(query.get('format')==='quote'||!availabilityEnabled())return legacyQuote(request);
 const state=await publicShopAvailability();
 if(!state.configuratorEnabled)return closedShopResponse(false,request.method,false,true,state.shopEnabled);
 const catalog=await publishedManifolds().then(publicManifoldModel).catch(()=>null);
 const data=JSON.stringify({catalog:catalog??[],unavailable:catalog===null,shopEnabled:state.shopEnabled}).replace(/</g,'\\u003c');
 const html=`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Konfigurator kolektora turbo | RPM Custom</title><meta name="description" content="Dopasuj kolektor turbo RPM Custom do swojego projektu."><link rel="canonical" href="https://rpmcustom.pl/konfigurator"><meta property="og:image" content="https://rpmcustom.pl/manifold-workshop-social.jpg"><link rel="stylesheet" href="/manifold-configurator/style.css"><script defer src="/manifold-configurator/client.js"></script></head><body>
 <header class="topbar"><a href="/konfigurator" class="brand"><img alt="RPM Custom" width="147" height="50" src="/optimized/logo.webp"></a><span class="toplabel">KONFIGURATOR KOLEKTORA TURBO</span><a class="shop-link" href="${state.shopEnabled?'/sklep':'/'}">${state.shopEnabled?'Przejdź do sklepu ↗':'Strona główna RPM'}</a></header>
 <main id="app"><p class="loading" role="status">Ładowanie konfiguratora…</p><noscript>Włącz JavaScript, aby skonfigurować kolektor.</noscript></main>
 <script type="application/json" id="config-data">${data}</script>
 <footer><span>RPM CUSTOM · PERFORMANCE &amp; MOTORSPORT</span><a href="mailto:info@rpmcustom.pl">info@rpmcustom.pl</a></footer></body></html>`;
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',...(!seoEnabled()?{'X-Robots-Tag':'noindex, nofollow'}:{}),'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'}});
}
