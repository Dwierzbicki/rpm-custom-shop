// Run against an isolated catalog with available and unavailable products.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://localhost:3000';
const path = process.env.RPM_LISTING_PATH ?? '/sklep';
const variantSku = process.env.RPM_UI_VARIANT_SKU;
const screenshots = process.env.RPM_UI_SCREENSHOTS;
const profiles = [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const browser = await chromium.launch();
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const screenshot = {animations:'disabled',style:'nextjs-portal {display:none}'};

try {
 if (screenshots) await mkdir(screenshots, {recursive:true});
 for (const [width,height] of profiles) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<=390});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base+path,{waitUntil:'domcontentloaded'});
  const card = page.locator('.fplp-card').first();
  await card.waitFor();
  const header = page.locator('.rpm-header-v2');
  const menu = header.getByRole('button',{name:'Kategorie produktów',exact:true});
  if (width<=1024) {
   await menu.click();
   assert.equal(await menu.getAttribute('aria-expanded'),'true');
   await page.locator('.rpm-drawer-head button:focus').waitFor();
   await page.keyboard.press('Escape');
   assert.equal(await menu.getAttribute('aria-expanded'),'false');
   assert.ok(await menu.evaluate(el=>el===document.activeElement),'menu receives focus after close');
  }
  if (width<=800) {
   assert.ok((await header.boundingBox()).height<=112,'compact header');
   assert.ok((await menu.boundingBox()).height>=44,'menu touch target');
  }
  assert.ok(await fits(page),'initial viewport fit');
  if (screenshots) await page.screenshot({path:screenshots+'/'+width+'x'+height+'.png',...screenshot});

  const toggle = page.locator('.fplp-mobile-filter');
  const filters = page.locator('#fplp-filters');
  const removable = page.getByRole('button',{name:'Usuń filtr: Niedostępne'});
  if (width<=900) {
   assert.ok(!(await filters.isVisible()),'filters start closed');
   await toggle.focus();
   await page.keyboard.press('Enter');
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   if (screenshots&&width===390) await page.screenshot({path:screenshots+'/390x844-filtry.png',...screenshot});
  } else assert.ok(await filters.isVisible(),'desktop sidebar');
  const pending = page.waitForResponse(r=>r.ok()&&r.url().includes('/api/catalog/fmic?')&&new URL(r.url()).searchParams.get('stock')==='unavailable');
  await filters.getByRole('radio',{name:'Niedostępne',exact:true}).check();
  await pending;
  if (width<=900) {
   assert.match(await toggle.innerText(),/Filtry\s+1/);
   await filters.getByRole('button',{name:'Pokaż wyniki'}).click();
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.ok(await toggle.evaluate(el=>el===document.activeElement),'focus returns to filter toggle');
  }
  await removable.click();
  await removable.waitFor({state:'detached'});
  if (width<=900) assert.equal((await toggle.innerText()).trim(),'Filtry');
  await page.getByRole('button',{name:'Widok listy'}).click();
  await page.locator('.fplp-list').waitFor();
  await page.getByRole('button',{name:'Widok siatki'}).click();

  if (variantSku) {
   const swatch = page.locator('[data-variant-sku="'+variantSku+'"]');
   await swatch.click();
   const selected = page.locator('.fplp-card[data-listing-sku="'+variantSku+'"]');
   await selected.locator('.fplp-name').click();
   await page.waitForURL(url=>url.pathname.startsWith('/produkt/'));
   await page.goBack();
   await selected.locator('[aria-pressed=true][data-variant-sku="'+variantSku+'"]').waitFor();
  }
  await header.getByRole('button',{name:'English',exact:true}).click();
  assert.ok(await header.getByRole('combobox',{name:'Search products'}).isVisible());
  if (width<=900) assert.equal((await toggle.innerText()).trim(),'Filters');
  assert.ok(await fits(page),'English viewport fit');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await page.close();
 }
 const page = await browser.newPage({viewport:{width:799,height:900}});
 await page.goto(base+path);
 await page.locator('.fplp-card').first().waitFor();
 for (const width of [799,800,801,899,900,901,439,440,441]) {
  await page.setViewportSize({width,height:900});
  assert.equal(await page.locator('.fplp-mobile-filter').isVisible(),width<=900,'filter breakpoint '+width);
  assert.ok(await fits(page),'breakpoint '+width);
  if (width<=800) assert.ok((await page.locator('.rpm-header-v2').boundingBox()).height<=112,'header breakpoint '+width);
  console.log('PASS breakpoint',width);
 }
} finally {
 await browser.close();
}
