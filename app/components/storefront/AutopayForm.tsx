export type AutopayFormData={action:string;fields:Record<string,string>};

export default function AutopayForm({payment,label}:{payment:AutopayFormData;label:string}){
 return <form action={payment.action} method="post">
  {Object.entries(payment.fields).map(([name,value])=><input key={name} type="hidden" name={name} value={value}/>)}
  <button className="primary" type="submit">{label}</button>
 </form>;
}
