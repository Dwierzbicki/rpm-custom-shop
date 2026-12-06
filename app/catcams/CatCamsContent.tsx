'use client';

import {ArrowRight, ArrowUpRight, Mail} from 'lucide-react';
import {useStorefrontLanguage} from '../components/storefront/hooks/useStorefrontLanguage';
import styles from './catcams.module.css';

const manufacturerCatalogue = 'https://www.catcams.com/tabid/477/default.aspx';
const assets = '/brands/cat-cams/';
const shopUrl = '/sklep?' + new URLSearchParams({q: 'Cat Cams'});

export default function CatCamsContent() {
 const {lang} = useStorefrontLanguage();
 const tr = (pl: string, en: string) => lang === 'en' ? en : pl;
 const details = [
  tr('Marka, model i kod silnika', 'Make, model and engine code'),
  tr('Zastosowanie i planowany zakres obrotów', 'Intended use and target rev range'),
  tr('Obecne modyfikacje silnika', 'Current engine modifications'),
  tr('Numer części Cat Cams, jeśli go znasz', 'Cat Cams part number, if known'),
 ];
 const subject = tr('Cat Cams – dobór wałków rozrządu', 'Cat Cams – camshaft selection');
 const body = details.map(detail => detail + ': ').join('\n');
 const email = 'mailto:info@rpmcustom.pl?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

 return <main className={styles.page}>
  <section className={styles.hero} aria-labelledby="catcams-title">
   <div className={styles.intro}>
    <img className={styles.logo} src={assets + 'logo.webp'} width={760} height={152} alt="Cat Cams" />
    <h1 id="catcams-title">{tr('Wałki rozrządu Cat Cams', 'Cat Cams camshafts')}</h1>
    <p>{tr(
     'RPM Custom współpracuje z Cat Cams. Pomożemy dobrać profil wałków do silnika, jego modyfikacji i planowanego zastosowania.',
     'RPM Custom works with Cat Cams. We can help you choose a camshaft profile for your engine, its modifications and how you plan to use it.',
    )}</p>
    <div className={styles.actions}>
     <a className={styles.primary} href={email}>{tr('Zapytaj o dobór', 'Ask about fitment')} <ArrowRight size={19} aria-hidden="true" /></a>
     <a className={styles.secondary} href={shopUrl}>{tr('Sprawdź w katalogu RPM', 'Search the RPM catalogue')}</a>
    </div>
   </div>
   <figure className={styles.heroPhoto}>
    <img src={assets + 'walki-vag.webp'} width={1240} height={810} alt={tr('Dwa stalowe wałki rozrządu Cat Cams do VAG 1.8T 20V', 'Two Cat Cams steel camshafts for VAG 1.8T 20V')} fetchPriority="high" />
    <figcaption>{tr('VAG 1.8T 20V · zdjęcie producenta', 'VAG 1.8T 20V · manufacturer photo')}</figcaption>
   </figure>
  </section>

  <div className={styles.details}>
   <section className={styles.panel} aria-labelledby="catcams-range">
    <img className={styles.detailPhoto} src={assets + 'walki.webp'} width={512} height={384} alt={tr('Zbliżenie krzywek wałków Cat Cams', 'Close-up of Cat Cams camshaft lobes')} loading="lazy" />
    <div className={styles.panelBody}>
     <h2 id="catcams-range">{tr('Profile i osprzęt rozrządu', 'Cam profiles and valvetrain parts')}</h2>
     <p>{tr(
      'Katalog producenta grupuje wałki według marki i silnika. Przy doborze sprawdzamy też, czy dany profil wymaga innych sprężyn zaworowych lub talerzyków.',
      'The manufacturer lists camshafts by make and engine. When selecting a profile, we also check whether it requires different valve springs or retainers.',
     )}</p>
     <a className={styles.textLink} href={manufacturerCatalogue}>{tr('Katalog producenta', 'Manufacturer catalogue')} <ArrowUpRight size={18} aria-hidden="true" /></a>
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
