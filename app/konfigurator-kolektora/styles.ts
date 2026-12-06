export const styles=`
:root {
 color-scheme:dark; --text:#f4f3f5; --muted:#b9bec8; --edge:#3a3f49;
 --surface:#171a21; --field:#11141a; --accent:#ff7890; --red:#b6193d;
 --gutter:clamp(16px,4vw,36px);
 font:16px/1.5 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#0d0f14;color:var(--text)}
a{color:inherit;text-underline-offset:.25em}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{
 outline:2px solid #ff91a2;outline-offset:3px;
}
header{border-bottom:1px solid #292c35;background:#101217}
nav,main,footer{max-width:1260px;margin:auto;padding-inline:var(--gutter)}
nav{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:62px}
.brand{font-size:clamp(1rem,2vw,1.22rem);font-weight:900;font-style:italic;letter-spacing:.035em;text-decoration:none}
.brand span{color:var(--accent)}
.nav-link{padding:10px 0;color:#d1d4dc;font-size:.88rem;text-decoration:none}
.nav-link:hover{color:#fff;text-decoration:underline}
main{padding-top:clamp(14px,3vw,30px)}
.hero{
 display:grid;grid-template-columns:minmax(0, .94fr) minmax(0, 1.06fr);
 position:relative;isolation:isolate;overflow:hidden;
 border:1px solid #373740;border-radius:16px;
 background:#16151a;margin-bottom:clamp(20px,4vw,40px);
}
.hero-copy{
 z-index:1;align-self:center;display:grid;justify-items:start;gap:16px;min-width:0;
 padding:clamp(22px,4.7vw,62px);
 background:radial-gradient(ellipse at 0% 90%,#421824 0%,transparent 78%);
}
.hero h1{font-size:clamp(2rem,4.95vw,4.3rem);line-height:1;letter-spacing:-.055em;font-style:italic;font-weight:850;margin:0}
.hero-copy>p{max-width:40ch;color:#d2cdd5}
.hero .button{margin-top:4px}
.hero figure{position:relative;margin:0;min-width:0;min-height:340px;background:#1a1b22}
.hero img{display:block;width:100%;height:100%;position:absolute;inset:0;object-fit:cover;object-position:center}
.hero figure::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(17,17,22,.20),transparent 30%),linear-gradient(0deg,#10111765,transparent 35%)}
.hero figcaption{
 position:absolute;z-index:1;bottom:12px;right:12px;max-width:calc(100% - 24px);
 background:#121318e8;color:#ece8ed;font-size:.73rem;padding:5px 9px;border-radius:5px;
}
.eyebrow{font-size:.73rem;letter-spacing:.12em;color:var(--accent);font-weight:800;text-transform:uppercase}
h1,h2,p{margin:0}
h2{font-size:clamp(1.2rem,2.1vw,1.65rem);line-height:1.2;letter-spacing:-.025em}
.hint,.note,.section-copy{color:var(--muted)}
.workspace{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:clamp(14px,2.5vw,25px);align-items:start}
.panel{display:grid;gap:17px;padding:clamp(16px,2.5vw,26px);border:1px solid var(--edge);border-radius:13px;background:var(--surface);min-width:0}
.panel + .panel{margin-top:13px}
.panel-heading{display:grid;gap:5px}
.summary{background:linear-gradient(160deg,#2c1a25 0%,#191920 50%,#171a21 85%);border-top:2px solid #f04e72}
.summary h2{font-size:clamp(1.12rem,2vw,1.45rem)}
.summary .actions,.share .actions{display:grid}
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
.form-action p:empty,#copy-status:empty{display:none}
.price-block{display:grid;gap:4px;padding-block:0 9px}
.price{font-weight:850;font-size:clamp(1.5rem,3.8vw,2.6rem);line-height:1.08;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
dl{margin:0}
.line{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:8px;border-top:1px solid #40404b;padding:8px 0;font-size:.88rem}
dt{color:var(--muted)}
dd{margin:0;text-align:right;overflow-wrap:anywhere;font-weight:650}
.hint,.note,.message,.section-copy{font-size:.88rem}
.message{border-left:3px solid #f4bb72;padding-left:9px;color:#ffd9a8}
.share h2{font-size:1.13rem}
.share .actions{grid-template-columns:repeat(2,minmax(0,1fr))}
.share .actions>*{font-size:.83rem;padding-inline:8px}
footer{padding-block:29px;font-size:.82rem;color:var(--muted)}
@media(min-width:950px) and (min-height:840px){
 .results{position:sticky;top:16px}
}
@media(max-width:850px){
 .workspace{grid-template-columns:1fr}
 .hero figure{min-height:260px}
 .summary .actions{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:630px){
 .hero{grid-template-columns:1fr}
 .hero-copy{padding:21px 17px;gap:10px}
 .hero h1{max-width:14ch;font-size:clamp(2rem,8vw,2.9rem)}
 .hero .button{margin-top:1px}
 .hero figure{min-height:0;aspect-ratio:2}
 .hero figcaption{bottom:8px;right:8px}
 .panel{gap:14px}
 .summary .actions{grid-template-columns:1fr}
}
@media(max-width:520px){
 .fields{grid-template-columns:1fr}
 .tabs a{min-width:min(100%,130px);flex:1}
 .form-action button{width:100%}
}
`;
