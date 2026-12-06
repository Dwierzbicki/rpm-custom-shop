'use client';

import {ArrowRight, ArrowUpRight, Mail} from 'lucide-react';
import {useStorefrontLanguage} from '../components/storefront/hooks/useStorefrontLanguage';
import styles from './catcams.module.css';

const manufacturerCatalogue = 'https://www.catcams.com/tabid/477/default.aspx';
const manufacturerRange = 'https://www.catcams.com/tabid/71/default.aspx?VIEWFILTER_type=id&VIEWFILTER_value=1';
const assets = '/brands/cat-cams/';
const shopUrl = '/sklep?' + new URLSearchParams({q: 'Cat Cams'});

const engineProfiles = [
 {
  engine: 'BMW M50',
  description: ['M50 bez VANOS i M50TU z VANOS na dolocie.', 'M50 without VANOS and M50TU with intake VANOS.'],
  profiles: [
   ['1301106', 'https://www.catcams.com/portals/0/SaveAsPdf/pn1301106.html'],
   ['1303956', 'https://www.catcams.com/portals/0/SaveAsPdf/pn1303956.html'],
  ],
 },
 {
  engine: 'BMW M52',
  description: ['M52 z pojedynczym VANOS i M52TU z podwójnym VANOS.', 'M52 with single VANOS and M52TU with dual VANOS.'],
  profiles: [
   ['1304213', 'https://www.catcams.com/portals/0/SaveAsPdf/pn1304213.html'],
   ['1304402', 'https://www.catcams.com/portals/0/SaveAsPdf/pn1304402.html'],
  ],
 },
 {
  engine: 'BMW M54',
  description: ['Potwierdzone profile dla M54B30 z podwójnym VANOS.', 'Verified profiles for the M54B30 with dual VANOS.'],
  profiles: [['1304504', 'https://www.catcams.com/tabid/340/Default.aspx?CAMSETUP_id=2723&ENGINE_id=357&Language=english']],
 },
 {
  engine: 'Toyota 2JZ-GTE',
  description: ['Profil dla 3.0 turbo. Przy doborze podaj wersję głowicy i informację o VVT-i.', 'Profile for the 3.0 turbo. Include the cylinder head version and VVT-i details in your enquiry.'],
  profiles: [['7100406', 'https://www.catcams.com/tabid/340/Default.aspx?CAMSETUP_id=872&ENGINE_id=210&Language=english']],
 },
];

export default function CatCamsContent() {
 const {lang} = useStorefrontLanguage();
 const tr = (pl: string, en: string) => lang === 'en' ? en : pl;
 const details = [
  tr('Marka, model i dokładny kod silnika', 'Make, model and exact engine code'),
  tr('Wersja głowicy, VANOS lub VVT-i', 'Cylinder head version, VANOS or VVT-i'),
  tr('Zastosowanie i planowany zakres obrotów', 'Intended use and target rev range'),
  tr('Obecne modyfikacje silnika', 'Current engine modifications'),
  tr('Numer części Cat Cams, jeśli go znasz', 'Cat Cams part number, if known'),
 ];
 const subject = tr('Cat Cams – dobór i dostępność części', 'Cat Cams – part selection and availability');
 const body = details.map(detail => detail + ': ').join('\n');
 const email = 'mailto:info@rpmcustom.pl?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

 return <main className={styles.page}>
  <section className={styles.hero} aria-labelledby="catcams-title">
   <div className={styles.intro}>
    <img className={styles.logo} src={assets + 'logo.webp'} width={760} height={152} alt="Cat Cams" />
    <h1 id="catcams-title">{tr('Wałki rozrządu Cat Cams', 'Cat Cams camshafts')}</h1>
    <p>{tr(
     'We współpracy z Cat Cams pomagamy dobrać wałki do BMW M50, M52 i M54 oraz Toyoty 2JZ-GTE. Dobór zależy od wersji silnika, modyfikacji i planowanego zastosowania.',
     'RPM Custom works with Cat Cams to help you select camshafts for BMW M50, M52 and M54 engines and the Toyota 2JZ-GTE. Selection depends on the engine version, modifications and intended use.',
    )}</p>
    <div className={styles.actions}>
     <a className={styles.primary} href={email}>{tr('Zapytaj o dobór', 'Ask about fitment')} <ArrowRight size={19} aria-hidden="true" /></a>
     <a className={styles.secondary} href={shopUrl}>{tr('Sprawdź w katalogu RPM', 'Search the RPM catalogue')}</a>
    </div>
   </div>
   <figure className={styles.heroPhoto}>
    <img src={assets + 'walki.webp'} width={512} height={384} alt={tr('Zbliżenie krzywek wałków Cat Cams', 'Close-up of Cat Cams camshaft lobes')} fetchPriority="high" />
    <figcaption>{tr('Wałki rozrządu · zdjęcie Cat Cams', 'Camshafts · photo by Cat Cams')}</figcaption>
   </figure>
  </section>

  <section className={styles.engines} aria-labelledby="catcams-engines">
   <h2 id="catcams-engines">{tr('Wałki według silnika', 'Camshafts by engine')}</h2>
   <div className={styles.engineGrid}>
    {engineProfiles.map(({engine, description, profiles}) => <article key={engine} className={styles.engine}>
     <h3>{engine}</h3>
     <p>{description[lang === 'en' ? 1 : 0]}</p>
     <span className={styles.profileLabel}>{tr('Przykładowe karty producenta', 'Example manufacturer data sheets')}</span>
     <div className={styles.profileLinks}>
      {profiles.map(([part, source]) => <a className={styles.textLink} href={source} key={part} aria-label={tr('Karta Cat Cams', 'Cat Cams data sheet') + ' ' + part}>
       {part} <ArrowUpRight size={15} aria-hidden="true" />
      </a>)}
     </div>
    </article>)}
   </div>
  </section>

  <div className={styles.details}>
   <section className={styles.panel} aria-labelledby="catcams-range">
    <div className={styles.panelBody}>
     <h2 id="catcams-range">{tr('Pełna gama Cat Cams', 'Full Cat Cams range')}</h2>
     <p>{tr(
      'Cat Cams oferuje wałki rozrządu, sprężyny zaworowe, talerzyki i inne elementy rozrządu. Pomożemy dobrać części z pełnej gamy i potwierdzimy dostępność oraz termin dla wybranego numeru.',
      'Cat Cams makes camshafts, valve springs, retainers and other valvetrain parts. We can help you choose from the full range and confirm availability and lead time for your part number.',
     )}</p>
     <div className={styles.catalogLinks}>
      <a className={styles.textLink} href={manufacturerCatalogue}>{tr('Katalog producenta', 'Manufacturer catalogue')} <ArrowUpRight size={18} aria-hidden="true" /></a>
      <a className={styles.textLink} href={manufacturerRange}>{tr('Wszystkie grupy produktów', 'All product categories')} <ArrowUpRight size={18} aria-hidden="true" /></a>
     </div>
    </div>
   </section>
   <section className={styles.panel} aria-labelledby="catcams-contact">
    <div className={styles.panelBody}>
     <h2 id="catcams-contact">{tr('Co podać w zapytaniu', 'What to include in your enquiry')}</h2>
     <ul>{details.map(detail => <li key={detail}>{detail}</li>)}</ul>
     <a className={styles.textLink} href={email}><Mail size={18} aria-hidden="true" /> info@rpmcustom.pl</a>
    </div>
   </section>
  </div>
 </main>;
}
