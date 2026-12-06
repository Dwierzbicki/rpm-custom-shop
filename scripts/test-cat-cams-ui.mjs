import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://127.0.0.1:3051';
const screenshots = process.env.RPM_SCREENSHOTS;
const profiles = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
const browser = await chromium.launch();
if (screenshots) await mkdir(screenshots, {recursive: true});

async function checkWidth(page) {
 assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'Horizontal overflow');
}

try {
 for (const [width, height] of profiles) {
  const page = await browser.newPage({viewport: {width, height}, isMobile: width <= 1024, hasTouch: width <= 1024});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
   if (response.url().includes('/brands/cat-cams/') && !response.ok()) errors.push(response.url() + ' ' + response.status());
  });
  assert.equal((await page.goto(base + '/catcams')).status(), 200);
  const main = page.getByRole('main');
  await main.getByRole('heading', {name: 'Wałki rozrządu Cat Cams', level: 1}).waitFor();
  await checkWidth(page);

  for (const photo of await main.locator('img:visible').all()) {
   await photo.scrollIntoViewIfNeeded();
   assert.ok(await photo.evaluate(async img => {await img.decode(); return img.naturalWidth > 0}));
  }
  const engineSection = main.getByRole('region', {name: 'Wałki według silnika'});
  const expectedProfiles = [
   ['BMW M50', ['1301106', '1303956']],
   ['BMW M52', ['1304213', '1304402']],
   ['BMW M54', ['1304504']],
   ['Toyota 2JZ-GTE', ['7100406']],
  ];
  for (const [engine, parts] of expectedProfiles) {
   const card = engineSection.getByRole('article').filter({has: page.getByRole('heading', {name: engine, exact: true})});
   assert.equal(await card.count(), 1);
   for (const part of parts) {
    const link = card.getByRole('link', {name: 'Karta Cat Cams ' + part});
    assert.equal(new URL(await link.getAttribute('href')).hostname, 'www.catcams.com');
   }
  }
  assert.match(await engineSection.getByRole('article').filter({hasText: 'BMW M54'}).innerText(), /M54B30/);
  const contact = main.getByRole('link', {name: 'Zapytaj na Messengerze'});
  assert.equal(await contact.getAttribute('href'), 'https://m.me/RPMCustomPL');
  assert.equal(await contact.getAttribute('target'), '_blank');
  assert.equal(await main.getByRole('link', {name: 'Otwórz Messenger'}).getAttribute('href'), 'https://m.me/RPMCustomPL');
  const enquiry = main.getByRole('region', {name: 'Co podać w zapytaniu'});
  assert.match(await enquiry.innerText(), /kod silnika/i);
  assert.match(await enquiry.innerText(), /VANOS lub VVT-i/);
  const shop = new URL(await main.getByRole('link', {name: 'Sprawdź w katalogu RPM'}).getAttribute('href'), base);
  assert.equal(shop.pathname, '/sklep');
  assert.equal(shop.searchParams.get('q'), 'Cat Cams');
  assert.equal(await main.getByRole('link', {name: 'Katalog producenta'}).getAttribute('href'), 'https://www.catcams.com/tabid/477/default.aspx');
  assert.equal(await main.getByRole('link', {name: 'Wszystkie grupy produktów'}).getAttribute('href'), 'https://www.catcams.com/tabid/71/default.aspx?VIEWFILTER_type=id&VIEWFILTER_value=1');
  assert.equal(await page.getByRole('contentinfo').getByRole('link', {name: 'Cat Cams', exact: true}).getAttribute('href'), '/catcams');
  assert.ok((await contact.boundingBox()).height >= 44);
  await contact.focus();
  assert.equal(await contact.evaluate(link => document.activeElement === link && getComputedStyle(link).outlineStyle === 'solid'), true);
  await contact.blur();
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  if (screenshots) await page.screenshot({path: join(screenshots, width + 'x' + height + '.png'), fullPage: true});

  await page.getByRole('button', {name: 'English'}).click();
  await main.getByRole('heading', {name: 'Cat Cams camshafts', level: 1}).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await main.getByRole('link', {name: 'Ask on Messenger'}).getAttribute('href'), 'https://m.me/RPMCustomPL');
  assert.match(await main.getByRole('region', {name: 'What to include in your enquiry'}).innerText(), /engine code/i);
  await main.getByRole('region', {name: 'Camshafts by engine'}).waitFor();
  await checkWidth(page);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS Cat Cams ' + width + 'x' + height + ' PL/EN, links, images, focus');
 }

 const page = await browser.newPage();
 await page.goto(base + '/catcams');
 for (const width of [439, 440, 441, 799, 800, 801, 999, 1000, 1001]) {
  await page.setViewportSize({width, height: 900});
  await checkWidth(page);
 }
 await page.goto(base);
 const partner = page.getByRole('link', {name: 'Poznaj Cat Cams'});
 await partner.click();
 await page.waitForURL('**/catcams');
 const catalog = page.getByRole('link', {name: 'Sprawdź w katalogu RPM'});
 await catalog.click();
 await page.waitForURL('**/sklep?q=Cat+Cams');
 await page.goto(base);
 await page.getByRole('link', {name: 'Pełna gama produktów'}).click();
 await page.waitForURL('**/catcams#catcams-range');
 await page.getByRole('heading', {name: 'Pełna gama Cat Cams'}).waitFor();
 console.log('PASS Cat Cams breakpoints, discovery, catalogue and full range navigation');
} finally {
 await browser.close();
}
