import {ArrowRight} from 'lucide-react';
import styles from './home-cat-cams.module.css';

export default function HomeCatCams({lang}: {lang: 'pl' | 'en'}) {
 const en = lang === 'en';

 return <section className={styles.banner} aria-labelledby="home-cat-cams-title">
  <div className={styles.copy}>
   <img className={styles.logo} src="/brands/cat-cams/logo.webp" alt="Cat Cams" width={760} height={152} loading="lazy" decoding="async" />
   <h2 id="home-cat-cams-title">{en ? 'Cat Cams camshafts' : 'Wałki rozrządu Cat Cams'}</h2>
   <p>{en ? 'Explore camshafts for BMW M50, M52 and M54B30 and the Toyota 2JZ-GTE, plus the full Cat Cams range.' : 'Sprawdź wałki do BMW M50, M52 i M54B30 oraz Toyoty 2JZ-GTE i poznaj pełną gamę Cat Cams.'}</p>
   <div className={styles.actions}>
    <a className={styles.cta} href="/catcams">{en ? 'Explore Cat Cams' : 'Poznaj Cat Cams'} <ArrowRight size={17} aria-hidden="true" /></a>
    <a className={styles.range} href="/catcams#catcams-range">{en ? 'Full product range' : 'Pełna gama produktów'}</a>
   </div>
  </div>
  <div className={styles.photo}>
   <img src="/brands/cat-cams/walki.webp" alt={en ? 'Close-up of Cat Cams camshaft lobes' : 'Zbliżenie krzywek wałków Cat Cams'} width={512} height={384} loading="lazy" decoding="async" />
  </div>
 </section>;
}
