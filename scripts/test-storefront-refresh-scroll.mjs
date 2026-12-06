import assert from 'node:assert/strict';
import {chromium, webkit} from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://127.0.0.1:3059';
const browserType = process.env.RPM_BROWSER === 'webkit' ? webkit : chromium;
const profiles = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
const browser = await browserType.launch();

async function scrollDown(page) {
 const offset = await page.evaluate(() => {
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  window.scrollTo({top: Math.min(maxScroll, 900), behavior: 'instant'});
  return window.scrollY;
 });
 assert.ok(offset > 100, 'fixture must be long enough to scroll');
}

async function assertReloadAtTop(page, ready) {
 await scrollDown(page);
 await page.reload();
 await page.locator(ready).first().waitFor();
 await page.waitForFunction(() => window.scrollY === 0, undefined, {timeout: 3000});
 await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
 assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
 assert.equal(await page.evaluate(() => window.scrollY), 0, new URL(page.url()).pathname + ' should stay at the top after reload');
}

try {
 for (const [width, height] of profiles) {
  const page = await browser.newPage({viewport: {width, height}, isMobile: width <= 390, hasTouch: width <= 1024});
  for (const [path, ready] of [
   ['/', '#rpm-home-title'],
   ['/catcams', '#catcams-title'],
   ['/produkt/produkt/RPM-00032', '.rpm-pdp-config'],
  ]) {
   await page.goto(base + path);
   await page.locator(ready).waitFor();
   await assertReloadAtTop(page, ready);
  }

  // Keep the small fixture scrollable above its last result on tall viewports.
  await page.addInitScript(() => {
   if (location.pathname !== '/sklep') return;
   document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '.fplp-list {padding-top: 800px}';
    document.head.append(style);
   }, {once: true});
  });
  await page.goto(base + '/sklep?q=');
  const items = page.locator('.fplp-name');
  await items.first().waitFor();
  await page.getByRole('button', {name: 'Widok listy'}).click();
  await page.locator('.fplp-list').waitFor();
  await assertReloadAtTop(page, '.fplp-list .fplp-name');
  assert.equal(new URL(page.url()).search, '?q=');

  const product = items.last();
  await product.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  assert.ok(before > 100);
  await product.click();
  await page.waitForURL('**/produkt/**');
  await page.goBack();
  await page.locator('.fplp-list .fplp-name').first().waitFor();
  await page.waitForFunction(offset => Math.abs(window.scrollY - offset) <= 64, before);

  await page.goto(base + '/catcams#catcams-range');
  const range = page.locator('#catcams-range');
  await range.waitFor();
  await page.waitForFunction(() => window.scrollY > 100);
  await page.close();
  console.log('PASS ' + browserType.name() + ' refresh, Back and anchor ' + width + 'x' + height);
 }
} finally {
 await browser.close();
}
