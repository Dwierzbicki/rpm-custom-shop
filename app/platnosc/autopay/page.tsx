import StorefrontFooter from '../../components/storefront/StorefrontFooter';
import StandaloneStorefrontHeader from '../../components/storefront/StandaloneStorefrontHeader';
import AutopayForm from '../../components/storefront/AutopayForm';
import {autopayFormAction,autopayStart,getAutopaySandbox,verifyAutopayReturn} from '../../lib/autopay';
import {getAutopayOrder} from '../../lib/autopay-orders';

export const dynamic='force-dynamic';

export default async function AutopayStatus({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const config=getAutopaySandbox();
 const reference=params.OrderID;
 const order=config&&verifyAutopayReturn(config,params.ServiceID,reference,params.Hash)?await getAutopayOrder(reference):null;
 const title=order?.status==='paid'?'Płatność testowa potwierdzona':order?.status==='failed'?'Płatność testowa nieudana':order?'Oczekiwanie na potwierdzenie płatności testowej':'Nie można potwierdzić statusu płatności';
 return <>
  <StandaloneStorefrontHeader/>
  <main className="page rpm-purchase-page">
   <div className="rpm-purchase-panel">
    <h1>{title}</h1>
    {order&&<p>Zamówienie #{order.id} · {new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(Number(order.total))}</p>}
    {config&&order?.status==='failed'&&typeof reference==='string'&&<AutopayForm payment={{action:autopayFormAction,fields:autopayStart(config,reference,order.total,order.email)}} label="Ponów płatność testową"/>}
    {order?.status==='pending'&&<p>Odśwież tę stronę za chwilę. Status potwierdza Autopay.</p>}
    <a className="outline" href="/sklep">Wróć do sklepu</a>
   </div>
  </main>
  <StorefrontFooter/>
 </>;
}
