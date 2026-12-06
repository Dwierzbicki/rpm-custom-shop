import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://127.0.0.1:3057';
const screenshots = process.env.RPM_SCREENSHOTS;
const messenger = 'https://m.me/RPMCustomPL';
const profiles = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]];
const browser = await chromium.launch();
if (screenshots) await mkdir(screenshots, {recursive: true});

async function contact(link) {
 await link.waitFor();
 assert.equal(await link.getAttribute('href'), messenger);
 assert.equal(await link.getAttribute('target'), '_blank');
 assert.match(await link.getAttribute('rel'), /\bnoopener\b/);
 const box = await link.boundingBox();
 const viewport = await link.evaluate(() => innerWidth);
 assert.ok(box.width > 0 && box.x >= 0 && box.x + box.width <= viewport + 1);
}

try {
 for (const [width, height] of profiles) {
  const page = await browser.newPage({viewport: {width, height}, hasTouch: width <= 1024});
  const save = async (location, label) => {
   if (screenshots) await location.screenshot({path: join(screenshots, label + '-' + width + 'x' + height + '.png'), style: '.rpm-header-v2{position:relative!important}', animations: 'disabled'});
  };

  await page.goto(base);
  const projects = page.locator('#rpm-custom-home .rpm-hp-custom-copy');
  const projectsLink = projects.getByRole('link', {name: 'Zapytaj na Messengerze'});
  await contact(projectsLink);
  // Intercept the external request so the test never signs in or sends a message.
  await page.context().route(messenger, route => route.fulfill({body: 'Messenger test destination'}));
  const [popup] = await Promise.all([page.waitForEvent('popup'), projectsLink.click()]);
  await popup.waitForURL(messenger);
  assert.equal(new URL(page.url()).pathname, '/');
  await popup.close();
  const footer = page.getByRole('contentinfo');
  await contact(footer.getByRole('link', {name: 'Napisz na Messengerze'}));
  assert.equal(await footer.getByRole('link', {name: 'info@rpmcustom.pl'}).getAttribute('href'), 'mailto:info@rpmcustom.pl');
  await save(projects, 'projects');

  await page.goto(base + '/produkt/produkt/RPM-00032');
  const pdpContact = page.locator('#rpm-pdp-delivery').getByRole('link', {name: /Messengerze.*RPM-00032/});
  await contact(pdpContact);
  await save(pdpContact, 'manifold');

  await page.goto(base + '/informacje');
  await contact(page.locator('#kontakt').getByRole('link', {name: 'napisz na Messengerze'}));
  assert.equal(await page.locator('#zwroty').getByRole('link', {name: 'info@rpmcustom.pl'}).getAttribute('href'), 'mailto:info@rpmcustom.pl');
  await save(page.locator('#kontakt'), 'contact');

  await page.goto(base + '/power-guides');
  const options = page.locator('.rpm-builder-options');
  await options.getByRole('button', {name: /BMW M54/}).click();
  await options.getByRole('button', {name: /M54B30/}).click();
  await page.getByRole('button', {name: 'Dalej'}).click();
  await options.getByRole('button', {name: /^Ulica/}).click();
  const preferences = page.locator('.rpm-build-preferences');
  for (const name of ['fuel', 'pistons', 'rods', 'priority']) {
   await preferences.locator('input[name$="-' + name + '"]').first().check();
  }
  await preferences.getByRole('button', {name: 'Budżetu nie ustalono'}).click();
  await preferences.getByRole('button', {name: 'Wygeneruj zestaw części'}).click();
  const sourcing = page.locator('#rpm-build-sourcing');
  await sourcing.locator('summary').click();
  await contact(sourcing.getByRole('link', {name: 'Zapytaj na Messengerze'}));
  assert.ok(await sourcing.getByRole('button', {name: 'Pobierz specyfikację'}).isEnabled());
  const workshop = page.locator('.rpm-build-workshop');
  await contact(workshop.getByRole('link', {name: 'Napisz do warsztatu na Messengerze'}));
  await save(workshop, 'workshop');
  await page.close();
  console.log('PASS Messenger ' + width + 'x' + height);
 }
} finally {
 await browser.close();
}
