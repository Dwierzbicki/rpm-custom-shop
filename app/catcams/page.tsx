import type {Metadata} from 'next';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import CatCamsContent from './CatCamsContent';

const title = 'Cat Cams – wałki rozrządu';
const description = 'Poznaj Cat Cams, partnera RPM Custom. Sprawdź katalog wałków rozrządu i zapytaj o dobór do swojego silnika.';

export const metadata: Metadata = {
 title,
 description,
 alternates: {canonical: '/catcams'},
 openGraph: {
  title,
  description,
  type: 'website',
  url: '/catcams',
  images: [{url: '/brands/cat-cams/walki-vag.webp', width: 1240, height: 810, alt: 'Wałki Cat Cams do VAG 1.8T 20V'}],
 },
 twitter: {card: 'summary_large_image', title, description, images: ['/brands/cat-cams/walki-vag.webp']},
};

export default function CatCamsPage() {
 return <>
  <StandaloneStorefrontHeader />
  <CatCamsContent />
  <StorefrontFooter />
 </>;
}
