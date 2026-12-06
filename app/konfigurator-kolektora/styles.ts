export const styles=`
:root {
 color-scheme:dark; --text:#f7f7f8; --muted:#b3b5ba; --edge:#353941;
 --surface:#17191e; --field:#090a0d; --accent:#f12748; --red:#d41134;
 --gutter:clamp(16px,3vw,24px);
 font:16px/1.5 Arial,system-ui,sans-serif;
}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--field);color:var(--text)}
a{color:inherit;text-underline-offset:.25em}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{
 outline:2px solid #ff91a2;outline-offset:3px;
}
header{border-bottom:1px solid var(--edge);background:var(--field)}
.store-header,main,footer{margin:auto;padding-inline:var(--gutter)}
.store-header{
 max-width:1800px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;
 align-items:center;gap:clamp(12px,2.4vw,28px);padding-block:12px;
}
.brand{display:grid;align-items:center;min-height:44px}
.brand img{display:block;width:clamp(110px,13vw,190px);height:auto}
.store-search{display:flex;min-width:0;background:var(--surface);border:1px solid var(--edge);border-radius:8px}
.store-search:focus-within{border-color:#ff7890}
.store-search input,.store-search button{border:0;background:transparent}
.store-search input{padding-inline:13px;font-size:1rem}
.store-search input::placeholder{color:var(--muted)}
.store-search button{padding:0 10px}
.store-nav{display:flex;gap:5px;align-items:center;justify-content:end}
.nav-link,.nav-icon{display:inline-flex;align-items:center;justify-content:center;min-height:44px;text-decoration:none;white-space:nowrap}
.nav-link{padding:0 10px;background:#22252c;border:1px solid var(--edge);border-radius:8px;font-size:.88rem;font-weight:700}
.nav-icon{width:44px}
.nav-link:hover,.nav-icon:hover{color:#ff7890}
.store-header svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
main,footer{max-width:1440px}
main{padding-top:clamp(14px,3vw,30px)}
.hero{
 display:grid;grid-template-columns:minmax(0, .94fr) minmax(0, 1.06fr);
 position:relative;isolation:isolate;overflow:hidden;
 border:1px solid var(--edge);border-radius:14px;
 background:var(--surface);margin-bottom:clamp(20px,4vw,40px);
}
.hero-copy{
 z-index:1;align-self:center;display:grid;justify-items:start;gap:16px;min-width:0;
 padding:clamp(22px,4.7vw,62px);
 background:radial-gradient(ellipse at 0% 90%,#341520 0%,transparent 78%);
}
.hero h1{font-size:clamp(2rem,4.95vw,4.3rem);line-height:1;letter-spacing:-.055em;font-style:italic;font-weight:850;margin:0}
.hero-copy>p{max-width:40ch;color:#d2cdd5}
.hero .button{margin-top:4px}
.workshop-gallery{display:grid;align-content:center;min-width:0;background:var(--surface)}
.workshop-gallery figure{margin:0}
#workshop-image{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:contain;background:#202124}
.workshop-gallery figcaption{padding:9px 14px;color:#ece8ed;font-size:.8rem}
.workshop-thumbs{display:flex;gap:8px;padding:0 14px 14px}
.workshop-thumbs button{
 padding:2px;min-height:44px;width:clamp(64px,18%,92px);
 background:transparent;border:1px solid var(--edge);border-radius:7px;
}
.workshop-thumbs button[aria-pressed="true"]{border-color:var(--accent)}
.workshop-thumbs img{display:block;width:100%;height:auto;aspect-ratio:3/2;border-radius:4px}
.eyebrow{font-size:.73rem;letter-spacing:.12em;color:#ff7890;font-weight:800;text-transform:uppercase}
h1,h2,p{margin:0}
h2{font-size:clamp(1.2rem,2.1vw,1.65rem);line-height:1.2;letter-spacing:-.025em}
.hint,.note,.section-copy{color:var(--muted)}
.workspace{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:clamp(14px,2.5vw,25px);align-items:start}
.panel{display:grid;gap:17px;padding:clamp(16px,2.5vw,26px);border:1px solid var(--edge);border-radius:13px;background:var(--surface);min-width:0}
.panel-heading{display:grid;gap:5px}
.summary{background:var(--surface);border-top:2px solid var(--accent)}
.summary h2{font-size:clamp(1.12rem,2vw,1.45rem)}
.summary .actions{display:grid}
.summary .actions .button{width:100%}
.tabs,.actions{display:flex;flex-wrap:wrap;gap:8px}
.tabs a,.button,button{
 display:inline-flex;align-items:center;justify-content:center;min-height:44px;
 padding:9px 14px;border:1px solid #535a67;border-radius:8px;background:#242833;
 color:var(--text);font:inherit;font-weight:680;line-height:1.25;text-align:center;text-decoration:none;cursor:pointer;
}
.tabs a{font-size:.88rem;background:#20232b}
.tabs a[aria-current]{background:#35222d;border-color:#e26784;color:#fff}
.button:hover,.tabs a:hover,button:hover{border-color:var(--accent)}
.primary{background:var(--red);border-color:#f05c77;color:#fff}
.primary:hover{background:#ce234b}
.setup-form,.fieldsets{min-width:0;display:grid;gap:15px}
.fieldset{display:grid;gap:9px;min-width:0;padding:13px;border:1px solid #353945;border-radius:9px;margin:0;background:#13161c}
.fieldset legend{padding:0 6px;color:#e3e1e9;font-size:.82rem;font-weight:750}
.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
label{min-width:0;display:grid;gap:5px;font-weight:650;font-size:.9rem}
input,select{
 width:100%;min-width:0;min-height:44px;border:1px solid #596170;border-radius:7px;
 background:var(--field);color:var(--text);padding:7px 10px;font:inherit;
}
select{font-size:.94rem;font-weight:600}
input{font-size:.87rem;font-weight:500}
.form-action{display:grid;gap:8px;align-items:center}
.form-action button{justify-self:start}
.form-action p:empty{display:none}
.price-block{display:grid;gap:4px;padding-block:0 9px}
.price{font-weight:850;font-size:clamp(1.5rem,3.8vw,2.6rem);line-height:1.08;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
dl{margin:0}
.line{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:8px;border-top:1px solid #40404b;padding:8px 0;font-size:.88rem}
dt{color:var(--muted)}
dd{margin:0;text-align:right;overflow-wrap:anywhere;font-weight:650}
.hint,.note,.message,.section-copy{font-size:.88rem}
.message{border-left:3px solid #f4bb72;padding-left:9px;color:#ffd9a8}
footer{padding-block:29px;font-size:.82rem;color:var(--muted)}
@media(min-width:950px) and (min-height:840px){
 .results{position:sticky;top:16px}
}
@media(max-width:850px){
 .workspace{grid-template-columns:1fr}
 .summary .actions{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:630px){
 .store-header{grid-template-columns:auto 1fr;gap:8px;padding-block:9px}
 .store-search{grid-column:1/-1;grid-row:2}
 .store-nav{gap:4px}
 .nav-link{padding-inline:7px}
 .hero{grid-template-columns:1fr}
 .hero-copy{padding:21px 17px;gap:10px}
 .hero h1{max-width:14ch;font-size:clamp(2rem,8vw,2.9rem)}
 .hero .button{margin-top:1px}
 .panel{gap:14px}
 .summary .actions{grid-template-columns:1fr}
}
@media(max-width:520px){
 .brand img{width:96px}
 .fields{grid-template-columns:1fr}
 .tabs a{min-width:min(100%,130px);flex:1}
 .form-action button{width:100%}
}
@media(max-width:355px){
 .store-header{padding-inline:12px}
 .brand img{width:80px}
 .nav-link{font-size:.8rem}
}
`;
