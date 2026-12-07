import type {Metadata} from 'next';
import {getCompanySettings} from '../lib/settings-db';
import {DEFAULT_COMPANY_SETTINGS} from '../lib/company-settings';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';
import MessengerLink from '../components/storefront/MessengerLink';

export const metadata:Metadata={title:'Informacje dla klientów',description:'Informacje o zamówieniach, dostawie, zwrotach i kontakcie z RPM Custom.'};

export const dynamic='force-dynamic';
export default async function CustomerInformationPage(){
 const company=await getCompanySettings().catch(()=>DEFAULT_COMPANY_SETTINGS);
 const email=company.email||'info@rpmcustom.pl';
 return <>
 <StandaloneStorefrontHeader/>
 <main className="page rpm-info-page">
  <div className="page-heading"><span className="eyebrow">RPM CUSTOM / CUSTOMER SERVICE</span><h1>Informacje dla klientów</h1><p>Zakupy, realizacja zamówień i kontakt z RPM Custom.</p></div>
  <section id="zamowienia"><h2>Jak zamawiać</h2><p>Wybierz produkty z <a href="/sklep">katalogu</a>, dodaj je do koszyka i sprawdź dane zgłoszenia. Formularz służy wyłącznie do wysłania niewiążącego zgłoszenia. Samo jego wysłanie nie powoduje zawarcia umowy ani obowiązku zapłaty. Dostępność, konfigurację, końcowy koszt wraz z dostawą, termin oraz warunki realizacji potwierdzamy indywidualnie. Umowa wymaga odrębnej akceptacji uzgodnionych warunków przez obie strony.</p></section>
  <section id="dostawa"><h2>Dostawa i płatności</h2><p>Dostępne metody dostawy i płatności oraz ich koszty zależą od zamówienia. Przed zawarciem umowy otrzymasz informację o całkowitej cenie, terminie i kosztach dostawy oraz sposobie płatności. Nie dokonuj przelewu na podstawie samego zgłoszenia. W sprawie dostawy nietypowych gabarytów i zamówień zagranicznych skontaktuj się z nami.</p></section>
  <section id="zwroty"><h2>Zwroty i reklamacje</h2><p>Konsument kupujący na odległość co do zasady może odstąpić od umowy w ciągu 14 dni od otrzymania towaru. Przepisy przewidują wyjątki, między innymi dla rzeczy nieprefabrykowanych wykonanych według indywidualnej specyfikacji klienta. Wyjątek nie obejmuje automatycznie wszystkich części tuningowych.</p><p>W przypadku niezgodności towaru z umową możesz złożyć reklamację. W celu skontaktowania się z nami napisz na <a href="mailto:info@rpmcustom.pl">info@rpmcustom.pl</a>. Nie ogranicza to ustawowych sposobów dochodzenia roszczeń. Więcej informacji o prawach konsumenta: <a href="https://prawakonsumenta.uokik.gov.pl/">UOKiK</a>.</p></section>
  <section id="dane-osobowe"><h2>Dane podawane w formularzu</h2><p>Dane kontaktowe, adres dostawy, informacje firmowe oraz wybrane produkty i uwagi są wykorzystywane do odpowiedzi na zgłoszenie, uzgodnienia warunków i obsługi ewentualnego zamówienia. Kontakt w sprawie danych osobowych: <a href={"mailto:"+email}>{email}</a>.</p><p>Nie wpisuj w uwagach danych wrażliwych ani informacji niezwiązanych z zamówieniem. Szczegółowa informacja o przetwarzaniu danych będzie dostępna przed publicznym uruchomieniem sprzedaży.</p></section>
  <section id="kontakt"><h2>Kontakt i dane sprzedawcy</h2>{company.name&&<p><strong>{company.name}</strong>{company.nip&&<> · NIP: {company.nip}</>}</p>}{company.street&&<p>{company.street}, {company.postalCode} {company.city}</p>}{company.phone&&<p>Telefon: <a href={"tel:"+company.phone.replace(/[^+0-9]/g, "")}>{company.phone}</a></p>}<p>E-mail: <a href={"mailto:"+email}>{email}</a></p><p>Dobór części, projekty indywidualne i wyceny: <MessengerLink>napisz na Messengerze</MessengerLink>.</p><p>Sprawy zamówień, zwroty i reklamacje: <a href="mailto:info@rpmcustom.pl">info@rpmcustom.pl</a>.</p><p>Pomoc drogowa: <a href="/autopomoc">RPM Custom Road Assistance</a>.</p></section>
 </main>
 <StorefrontFooter/>
 </>
}
