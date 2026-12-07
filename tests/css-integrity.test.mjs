import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

/**
 * The import list is deliberately ordered like the original single CSS file.
 * Reordering imports can change specificity/cascade results even if all rules
 * individually remain unchanged.
 */
const styleFiles=[
  "base.css",
  "brand.css",
  "product-gallery.css",
  "storefront-toast.css",
  "product-cart.css",
  "product-detail-final.css",
  "legacy-home-catalog.css",
  "shop-layout.css",
  "legacy-home-hero.css",
  "power-guides.css",
  "homepage-v2.css",
  "header-navigation-legacy.css",
  "header-category-cascade.css",
  "header-category-visual.css",
  "motolab.css",
  "catalog-modern.css",
  "header-navigation-responsive.css",
  "header-category-drawer.css",
  "header-category-flyouts.css",
  "header-navigation-fit.css",
  "homepage-responsive.css",
  "header-account.css",
  "product-placeholder.css",
  "community.css",
  "header-motorsport.css",
  "storefront-wide.css",
  "purchase-flow.css",
  "rpm-loader.css"
];
const imports=styleFiles.map(name=>`@import './styles/${name}';\n`).join('');
const globals=await readFile(new URL('../app/globals.css',import.meta.url),'utf8');
const sheets=await Promise.all(styleFiles.map(name=>
 readFile(new URL('../app/styles/'+name,import.meta.url),'utf8')
));
const css=sheets.join('');

test('globals.css imports all sections in their original cascade order',()=>{
 assert.equal(globals.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).join('\n'),imports.trim(),'unexpected inline declarations or import order change');
 assert.equal(sheets.length,styleFiles.length);
 for(let i=0;i<styleFiles.length;i++){
  assert.ok(sheets[i].length>0,'empty stylesheet '+styleFiles[i]);
  assert.ok(!sheets[i].includes('@import'),'nested import in '+styleFiles[i]);
 }
});

function rootRules(source){
 const rules=[];
 let depth=0,quote='',comment=false,start=0,open=0;
 for(let i=0;i<source.length;i++){
  const char=source[i],next=source[i+1];
  if(comment){if(char==='*'&&next==='/'){comment=false;i++}continue}
  if(quote){if(char==='\\'){i++;continue}if(char===quote)quote='';continue}
  if(char==='/'&&next==='*'){comment=true;i++;continue}
  if(char==='"'||char==="'"){quote=char;continue}
  if(char==='{'){if(depth===0)open=i;depth++;continue}
  if(char==='}'){
   depth--;
   assert.ok(depth>=0,'unexpected closing CSS brace');
   if(depth===0){
    const heading=source.slice(start,open).replace(/\/\*[\s\S]*?\*\//g,'').trim();
    assert.ok(heading,'empty stylesheet rule heading');
    rules.push({heading,body:source.slice(open,i+1)});
    start=i+1;
   }
  }
 }
 assert.equal(depth,0,'unclosed CSS block');
 assert.equal(quote,'','unclosed CSS string');
 assert.equal(comment,false,'unclosed CSS comment');
 return rules;
}

test('Each imported stylesheet has balanced CSS blocks and at least one rule',()=>{
 for(let i=0;i<styleFiles.length;i++)assert.ok(rootRules(sheets[i]).length>0,'missing rules in '+styleFiles[i]);
});

test('CSS has no exact duplicate top-level blocks',()=>{
 const seen=new Set();
 const rules=rootRules(css);
 assert.ok(rules.length>100,'expected all storefront CSS rules');
 for(const rule of rules){
  const key=rule.heading+'\u0000'+rule.body;
  assert.ok(!seen.has(key),'duplicate CSS rule: '+rule.heading);
  seen.add(key);
 }
});

test('critical storefront sections retain their CSS selectors',()=>{
 for(const selector of [
  '.rpm-header-v2','.rpm-desktop-root','.rpm-category-drawer',
  '.rpm-guide-page','.rpm-hp-hero','.rpm-products-modern',
  '.rpm-cart-layout','.rpm-toast-overlay','scrollbar-gutter:stable'
 ])assert.ok(css.includes(selector),'missing CSS selector '+selector);
});

const componentStyles=[
 {entry:'checkout-local.css',component:'CheckoutView.tsx',files:["checkout-confirmation-card.css","checkout-primary.css","checkout-details.css"]},
 {entry:'power-guides-detail.css',component:'PowerGuidesView.tsx',files:["power-guides-pricing.css","power-guides-recommendations.css","power-guides-cart.css"]},
 {entry:'fmic-product.css',component:'FmicProductPreview.tsx',files:["fmic-product-base.css","fmic-product-details.css","fmic-product-lightbox.css","fmic-product-layout.css","fmic-product-lightbox-size.css","fmic-product-refinements.css","fmic-product-purchase.css","fmic-product-premium.css","fmic-product-final-overrides.css"]},
 {entry:'fmic-listing.css',component:'FmicPreview.tsx',files:["fmic-listing-base.css","fmic-listing-controls.css","fmic-listing-layout.css","fmic-listing-search.css","fmic-listing-refinements.css","fmic-listing-media.css","fmic-listing-final-overrides.css"]}
];
for(const {entry,component,files} of componentStyles){
 test(entry+' retains ordered component-local imports and valid blocks',async()=>{
  const source=await readFile(new URL('../app/styles/'+entry,import.meta.url),'utf8');
  assert.equal(source.trim(),files.map(name=>`@import './${name}';`).join('\n'));
  const parts=await Promise.all(files.map(name=>readFile(new URL('../app/styles/'+name,import.meta.url),'utf8')));
  for(let i=0;i<parts.length;i++){
   assert.ok(rootRules(parts[i]).length>0,'missing rules in '+files[i]);
   assert.ok(!parts[i].includes('@import'),'nested component stylesheet import');
  }
  const componentSource=await readFile(new URL('../app/components/storefront/'+component,import.meta.url),'utf8');
  assert.ok(componentSource.includes("import '../../styles/"+entry+"';"));
 });
}

test('Admin Power Guides retains its local styles',async()=>{
 const source=await readFile(new URL('../app/admin/settings/power-guides/page.tsx',import.meta.url),'utf8');
 assert.ok(source.includes("import '../../../styles/power-guides-detail.css';"));
});

test('Admin-only styles retain ordered imports and critical selectors',async()=>{
 const names=["admin-foundation.css","admin-operations.css","admin-chart.css","admin-settings-security.css","settings-home.css"];
 const entry=await readFile(new URL('../app/styles/admin-local.css',import.meta.url),'utf8');
 assert.equal(entry.trim(),names.map(name=>`@import './${name}';`).join('\n'));
 const parts=await Promise.all(names.map(name=>readFile(new URL('../app/styles/'+name,import.meta.url),'utf8')));
 for(const part of parts)assert.ok(rootRules(part).length>0);
 assert.ok(parts.join('').includes('.admin-page'));
 assert.ok(!parts.join('').includes('.rpm-toast-overlay'));
 const layout=await readFile(new URL('../app/admin/layout.tsx',import.meta.url),'utf8');
 assert.ok(layout.includes("import '../styles/admin-local.css';"));
});

test('Retired homepage editor is not mounted or linked',async()=>{
 for(const path of ['app/page.tsx','app/components/storefront/HomeSections.tsx','app/admin/layout.tsx','app/globals.css']){
  const source=await readFile(new URL('../'+path,import.meta.url),'utf8');
  assert.doesNotMatch(source,/useHomepagePreview|InlineHomepageEditor|homepageDraft|data-rpm-edit|\/admin\/editor|homepage-editor\.css/);
 }
});

 test('Customer account routes retain standalone login styles',async()=>{
 const css=await readFile(new URL('../app/styles/customer-account.css',import.meta.url),'utf8');
 assert.ok(rootRules(css).length>0);
 for(const selector of ['.rpm-login-page','.rpm-login-card','.rpm-customer-google','.rpm-settings-error'])assert.ok(css.includes(selector));
 for(const route of ['login','register','forgot-password'])assert.ok((await readFile(new URL('../app/'+route+'/page.tsx',import.meta.url),'utf8')).includes('CustomerAuthPage'));
 assert.ok((await readFile(new URL('../app/components/shared/CustomerAuthPage.tsx',import.meta.url),'utf8')).includes("import '../../styles/customer-account.css';"));
 assert.ok((await readFile(new URL('../app/account/page.tsx',import.meta.url),'utf8')).includes("import '../styles/customer-account.css';"));
 });

test('Legacy radial navigation is retired while shop layout remains',async()=>{
 const css=await readFile(new URL('../app/styles/shop-layout.css',import.meta.url),'utf8');
 assert.ok(css.includes('.rpm-shop-page{min-height:65vh}'));
 assert.ok(css.includes('.rpm-shop-page{min-width:0}'));
 assert.ok(css.includes('.rpm-shop-back-categories:hover'));
 assert.doesNotMatch(globals,/legacy-shop-(?:directory|radial|inline)\.css/);
});
