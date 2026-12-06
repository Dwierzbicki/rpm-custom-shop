import type {Metadata} from 'next';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import CatCamsContent from './CatCamsContent';

const title = 'Wałki Cat Cams do BMW M50, M52, M54 i Toyoty 2JZ-GTE';
const description = 'Wałki rozrządu Cat Cams do BMW M50, M52, M54 i Toyoty 2JZ-GTE. Sprawdź karty producenta i zapytaj RPM Custom o dobór do swojego silnika.';

export const metadata: Metadata = {
 title,
 description,
 alternates: {canonical: '/catcams'},
 openGraph: {
  title,
  description,
  type: 'website',
  url: '/catcams',
  images: [{url: '/brands/cat-cams/walki.webp', width: 512, height: 384, alt: 'Wałki rozrządu Cat Cams'}],
 },
 twitter: {card: 'summary_large_image', title, description, images: ['/brands/cat-cams/walki.webp']},
};

export default function CatCamsPage() {
 return <>
  <StandaloneStorefrontHeader />
  <CatCamsContent />
  <StorefrontFooter />
 </>;
}
