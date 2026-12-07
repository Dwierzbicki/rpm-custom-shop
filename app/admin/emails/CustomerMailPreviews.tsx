'use client';
import {useState} from 'react';
import {customerMailTemplate,type CustomerMailKind,type CustomerMailLanguage} from '../../lib/customer-mail-template';
export default function CustomerMailPreviews(){
 const [kind,setKind]=useState<CustomerMailKind>('register'),[language,setLanguage]=useState<CustomerMailLanguage>('pl'),[mobile,setMobile]=useState(false);
 const preview=customerMailTemplate(kind,language,null);
 return <section className="rpm-settings-card"><h2>Wiadomości My RPM</h2><p>Podgląd rzeczywistych szablonów kont klientów. Podglądy nie zawierają prawdziwych tokenów i nie są wysyłane.</p><div className="rpm-settings-grid">
 <label className="rpm-settings-field">Rodzaj wiadomości<select value={kind} onChange={e=>setKind(e.target.value as CustomerMailKind)}><option value="register">Potwierdzenie adresu e-mail</option><option value="reset">Odzyskiwanie hasła</option><option value="welcome">Powitanie po aktywacji</option><option value="password_changed">Potwierdzenie zmiany hasła</option><option value="login_notice">Informacja o logowaniu</option></select></label>
 <label className="rpm-settings-field">Język<select value={language} onChange={e=>setLanguage(e.target.value as CustomerMailLanguage)}><option value="pl">Polski</option><option value="en">Angielski</option></select></label></div>
 <p><strong>Temat:</strong> {preview.subject}</p><div className="rpm-customer-actions"><button type="button" className="outline" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button type="button" className="outline" aria-pressed={mobile} onClick={()=>setMobile(true)}>Telefon</button></div>
 <div style={{display:'flex',justifyContent:'center',background:'#eef0f4',borderRadius:10,padding:8}}><iframe title="Podgląd HTML wiadomości My RPM" sandbox="" referrerPolicy="no-referrer" srcDoc={preview.html} style={{width:mobile?'390px':'100%',maxWidth:'100%',height:mobile?1100:900,border:0,pointerEvents:'none'}} tabIndex={-1}/></div>
 <details style={{marginTop:16}}><summary>Wersja tekstowa</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{preview.text}</pre></details>
 </section>
}
