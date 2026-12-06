export const styles=`
:root {
 color-scheme:dark; --text:#f7f7f8; --muted:#b3b5ba; --edge:#353941;
 --surface:#17191e; --field:#090a0d; --accent:#f12748; --red:#d41134;
 --gutter:clamp(16px,3vw,24px);
 font:16px/1.5 Arial,system-ui,sans-serif;
}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 42% 0%,#25161e,transparent 620px),var(--field);color:var(--text)}
a{color:inherit;text-underline-offset:.25em}
a:focus-visible,button:focus-visible,summary:focus-visible{
 outline:2px solid #ff91a2;outline-offset:3px;
}
header{border-bottom:1px solid var(--edge);background:var(--field)}
.store-header,main,footer{margin:auto;padding-inline:var(--gutter)}
.store-header{
 max-width:1800px;display:flex;justify-content:space-between;
 align-items:center;gap:clamp(12px,2.4vw,28px);padding-block:12px;
}
.brand{display:grid;align-items:center;min-height:44px}
.brand img{display:block;width:clamp(110px,13vw,190px);height:auto}
.store-nav{display:flex;gap:5px;align-items:center;justify-content:end}
.nav-link,.nav-icon{display:inline-flex;align-items:center;justify-content:center;min-height:44px;text-decoration:none;white-space:nowrap}
.nav-link{padding:0 10px;background:#22252c;border:1px solid var(--edge);border-radius:8px;font-size:.88rem;font-weight:700}
.nav-icon{width:44px}
.nav-link:hover,.nav-icon:hover{color:#ff7890}
.store-header svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
main,footer{max-width:1320px}
main{padding-top:clamp(18px,3vw,40px)}
.intro{margin-bottom:clamp(17px,2.6vw,32px)}
.intro h1{margin-top:7px;font-size:clamp(1.9rem,4.35vw,4.2rem);line-height:1.02;letter-spacing:-.055em;font-weight:800}
.workshop-gallery{
 display:grid;min-width:0;overflow:hidden;border:1px solid var(--edge);
 border-radius:18px;background:var(--surface);
}
.workshop-gallery h2{padding:14px 16px;font-size:1.06rem}
.workshop-gallery figure{margin:0}
#workshop-image{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:contain;background:#202124}
.workshop-gallery figcaption{padding:9px 14px;color:#ece8ed;font-size:.8rem}
.workshop-thumbs{display:flex;gap:8px;padding:0 14px 14px}
.workshop-thumbs button{
 padding:2px;min-height:44px;width:clamp(64px,18%,92px);
 background:transparent;border:1px solid var(--edge);border-radius:7px;
}
.workshop-thumbs button[aria-pressed="true"]{border-color:#ff7890;box-shadow:0 0 0 1px #ff7890}
.workshop-thumbs img{display:block;width:100%;height:auto;aspect-ratio:3/2;border-radius:4px}
.eyebrow{font-size:.73rem;letter-spacing:.12em;color:#ff7890;font-weight:800;text-transform:uppercase}
h1,h2,p{margin:0}
h2{font-size:clamp(1.2rem,2.1vw,1.65rem);line-height:1.2;letter-spacing:-.025em}
.hint,.note{color:var(--muted)}
.workspace{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:clamp(14px,2.5vw,25px);align-items:start}
.results{display:grid;gap:clamp(14px,2.5vw,25px);min-width:0}
.panel{display:grid;gap:18px;padding:clamp(14px,2.5vw,24px);border:1px solid var(--edge);border-radius:18px;background:var(--surface);min-width:0}
.setup{background:#121317;container-type:inline-size}
.panel-heading{display:grid;gap:10px;min-width:0}
.setup-heading{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px}
.choice-progress{color:#e1dbdf;background:#262127;border:1px solid #474049;border-radius:20px;padding:3px 9px;font-size:.73rem;font-weight:700;white-space:nowrap}
.summary{background:linear-gradient(145deg,#2c1a22 0%,var(--surface) 52%);border-top:2px solid var(--accent)}
.summary h2{font-size:clamp(1.12rem,2vw,1.45rem)}
.summary .actions{display:grid}
.summary .actions .button{width:100%}
.summary .actions .button[hidden]{display:none}
.tabs,.actions{display:flex;flex-wrap:wrap;gap:8px}
.tabs a,.button,button{
 display:inline-flex;align-items:center;justify-content:center;min-height:44px;
 padding:9px 14px;border:1px solid #535a67;border-radius:8px;background:#242833;
 color:var(--text);font:inherit;font-weight:680;line-height:1.25;text-align:center;text-decoration:none;cursor:pointer;
}
.tabs a{font-size:.88rem;background:#22252c}
.tabs a[aria-current]{background:#381b25;border-color:#ff7890;color:#fff}
.other-manifolds summary{width:fit-content;padding:11px 6px;min-height:44px;color:var(--muted);font-size:.88rem;cursor:pointer}
.other-manifolds .tabs{padding-block:3px 10px}
.button:hover,.tabs a:hover,button:hover{border-color:var(--accent)}
.primary{background:var(--red);border-color:#f05c77;color:#fff}
.primary:hover{background:#ce234b}
.setup-form,.fieldsets{min-width:0;display:grid;gap:16px}
.fieldset{min-width:0;margin:0;padding:12px clamp(10px,1.6vw,18px) 15px;border:1px solid var(--edge);border-radius:12px;background:#1a1b22}
.fieldset>legend{padding:0 7px;font-size:1rem;font-weight:750}
.fields{display:grid;gap:14px}
.choice-group{min-width:0;margin:0;padding:0;border:0}
.choice-group legend{padding:0;margin-bottom:6px;color:#edebee;font-size:.86rem;font-weight:700}
.choice-group legend span{color:var(--muted);font-size:.76rem;font-weight:400;margin-left:4px}
.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),1fr));gap:7px}
.choices-flange{grid-template-columns:repeat(2,minmax(0,1fr))}
.choices-wastegate{grid-template-columns:repeat(4,minmax(0,1fr))}
@container(min-width:450px){
 .choices-flange{grid-template-columns:repeat(3,minmax(0,1fr))}
}
.choice{position:relative;display:grid;min-width:0}
.choice-full{grid-column:1/-1}
.choice input{position:absolute;width:1px;height:1px;margin:0;clip-path:inset(50%);overflow:hidden}
.choice-tile{
 display:grid;align-content:center;gap:3px;min-height:44px;padding:8px 26px 8px 9px;position:relative;
 border:1px solid #4d515b;border-radius:8px;background:#14151b;font-size:.83rem;
 font-weight:650;line-height:1.22;overflow-wrap:anywhere;cursor:pointer;
}
.choice-tile::after{
 content:"";position:absolute;top:50%;right:8px;width:13px;height:13px;transform:translateY(-50%);
 border:1px solid #767b86;border-radius:50%;
}
.choice-tile small{color:#f5a1b3;font-size:.76rem;font-weight:700}
.choice:hover input:not(:disabled)+.choice-tile{border-color:#e487a0}
.choice input:checked+.choice-tile{border-color:#ff7890;background:#3a1c28}
.choice input:checked+.choice-tile::after{border:3px solid #ff8da3;background:#ff8da3;box-shadow:inset 0 0 0 2px #3a1c28}
.choice input:focus-visible+.choice-tile{outline:2px solid #ff91a2;outline-offset:2px}
.choice input:disabled+.choice-tile{color:#a1a1a9;border-style:dashed;cursor:not-allowed}
.choices-wastegate .choice:not(.choice-full) .choice-tile{text-align:center;padding:8px 4px;line-height:1.25}
.choices-wastegate .choice:not(.choice-full) .choice-tile::after{
 top:5px;right:5px;width:6px;height:6px;transform:none;border:0;background:transparent;box-shadow:none;
}
.choices-wastegate .choice:not(.choice-full) input:checked+.choice-tile::after{background:#ff8da3}
.form-action{display:grid;gap:8px;align-items:center}
.form-action button{width:100%;min-height:48px}
.form-action p:empty{display:none}
.price-block{display:grid;gap:5px;padding:14px 15px;border:1px solid var(--edge);border-radius:9px;background:var(--field)}
.price{font-weight:850;font-size:clamp(1.5rem,3.8vw,2.6rem);line-height:1.08;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
dl{margin:0}
.line{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:8px;border-top:1px solid #40404b;padding:8px 0;font-size:.88rem}
dt{color:var(--muted)}
dd{margin:0;text-align:right;overflow-wrap:anywhere;font-weight:650}
.hint,.note,.message{font-size:.88rem}
.message{border-left:3px solid #f4bb72;padding-left:9px;color:#ffd9a8}
footer{padding-block:29px;font-size:.82rem;color:var(--muted)}
@media(max-width:740px){
 .workspace{grid-template-columns:1fr}
}
@media(max-width:630px){
 .store-header{gap:8px;padding-block:9px}
 .store-nav{gap:4px}
 .nav-link{padding-inline:7px}
 .panel{gap:14px}
}
@media(max-width:520px){
 .brand img{width:96px}
 .tabs a{min-width:min(100%,130px);flex:1}
}
@media(max-width:355px){
 .store-header{padding-inline:12px}
 .brand img{width:80px}
 .nav-link{font-size:.8rem}
}

/* Configurator v2: numbered groups, live quote and touch-friendly purchasing. */
[hidden]{display:none!important}
.intro-copy{margin-top:12px;color:var(--muted);max-width:62ch}
.step-label{margin-top:4px;color:#ff7890;font-size:.78rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.family-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.family-tabs a{min-height:60px;padding:12px;white-space:normal;overflow-wrap:anywhere}
.step-number{display:inline-block;margin-right:5px;color:#ff7890;font-size:.8rem;font-weight:800;letter-spacing:.06em}
.fieldset{padding-top:16px}
.choice-tile{min-height:50px}
.option-tip{margin-top:8px;color:var(--muted);font-size:.77rem;line-height:1.55}
.wg-live{margin-top:9px;padding:8px 10px;border-left:2px solid var(--accent);background:#221820;color:#f5b5c3;font-size:.84rem;font-weight:650}
.build-info{display:grid;gap:4px;border:1px solid var(--edge);background:#14151b;border-radius:9px;padding:12px;font-size:.83rem;color:var(--muted)}
.build-info strong{color:var(--text)}
.quote-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.quote-tools button{font-size:.8rem;padding:8px}
#share-url{min-width:0;width:100%;color:var(--text);background:var(--field);border:1px solid var(--edge);padding:10px;border-radius:6px}
#cart-status:empty,#quote-details:empty{display:none}
button:disabled{opacity:.52;cursor:not-allowed}
.mobile-quote{display:none}
@media(min-width:1025px){
 .results{position:sticky;top:16px;max-height:calc(100dvh - 32px);overflow-y:auto;scrollbar-width:thin;padding-bottom:2px}
}
@media(max-width:1024px){
 .workspace{grid-template-columns:minmax(0,1fr)}
 .results{grid-template-columns:minmax(0,1fr) minmax(0,.8fr);align-items:start}
 .mobile-quote{position:fixed;z-index:20;bottom:0;left:0;right:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(130px,.7fr);align-items:center;gap:12px;padding:12px max(16px,env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:#15171cf5;border-top:1px solid var(--edge);box-shadow:0 -8px 28px #0006;backdrop-filter:blur(12px)}
 .mobile-quote div{display:grid;min-width:0;gap:2px}
 .mobile-quote strong{font-size:clamp(1rem,3vw,1.35rem);line-height:1.2;overflow-wrap:anywhere}
 .mobile-quote small{font-size:.7rem;color:var(--muted);line-height:1.25}
 .mobile-quote button{min-height:48px;font-size:.88rem}
 body:has(.mobile-quote:not([hidden])){padding-bottom:calc(105px + env(safe-area-inset-bottom))}
}
@media(max-width:640px){
 .results{grid-template-columns:minmax(0,1fr)}
 .family-tabs a{font-size:.82rem;padding:9px;min-width:0}
 .choices-wastegate{grid-template-columns:repeat(4,minmax(0,1fr))}
 .quote-tools{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:355px){
 .store-nav{gap:2px}
 .nav-icon{width:36px}
 .nav-link{padding-inline:5px}
 .mobile-quote{grid-template-columns:minmax(0,1fr) minmax(112px,.7fr);gap:8px;padding-inline:10px}
}
@media print{
 :root{color-scheme:light;--text:#111;--muted:#444;--edge:#aaa;--surface:#fff;--field:#fff}
 body{background:white!important;color:#111!important;padding:0!important}
 main{max-width:none;padding:0}
 header,.setup,.mobile-quote,.workshop-gallery,footer,.summary .actions{display:none!important}
 .workspace,.results{display:block;position:static;max-height:none;overflow:visible}
 .summary,.price-block,.build-info{background:white!important;color:#111;border-color:#aaa}
 .summary{break-inside:avoid}
 .eyebrow,.build-info strong{color:#111}
}

.selected-product-photo{border-bottom:1px solid var(--edge)}
.selected-product-photo img{display:block;width:100%;height:auto;max-height:300px;object-fit:contain;background:#202124}
@media print{
 header{display:block!important;background:white;border-bottom:1px solid #aaa;margin-bottom:16px}
 .store-header{padding:10px 0}
 .store-nav{display:none!important}
 .brand img{width:160px;filter:grayscale(1) brightness(.42)}
}

/* Wastegate diameters use the same visible radio indicator as other choices. */
.choices-wastegate .choice:not(.choice-full) .choice-tile{
 text-align:left;padding:8px 23px 8px 9px;
}
.choices-wastegate .choice:not(.choice-full) .choice-tile::after{
 top:50%;right:7px;width:13px;height:13px;transform:translateY(-50%);
 border:1px solid #767b86;border-radius:50%;background:transparent;
}
.choices-wastegate .choice:not(.choice-full) input:checked+.choice-tile::after{
 border:3px solid #ff8da3;background:#ff8da3;box-shadow:inset 0 0 0 2px #3a1c28;
}
@container(max-width:440px){
 .choices-wastegate{grid-template-columns:repeat(2,minmax(0,1fr))}
}

/* Keep the entire quote and workshop gallery together, without nested scrolling. */
@media screen and (min-width:1025px){
 main{max-width:1460px;padding-top:clamp(12px,2vh,24px)}
 .intro{margin-bottom:clamp(12px,2vh,22px)}
 .intro h1{font-size:clamp(1.9rem,3.2vw,3rem);margin-top:4px}
 .intro-copy{margin-top:6px;font-size:.88rem}
 .workspace{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:clamp(14px,2vw,24px)}
 .results{position:sticky;top:12px;max-height:none;overflow:visible;gap:10px;padding-bottom:0}
 .summary{padding:14px;gap:9px;border-radius:12px}
 .summary .panel-heading{gap:4px}
 .summary h2{font-size:clamp(1rem,1.2vw,1.2rem);line-height:1.2}
 .summary .eyebrow{font-size:.68rem}
 .summary .price-block{padding:8px 11px;gap:3px}
 .summary .price{font-size:clamp(1.65rem,2.4vw,2.15rem)}
 .summary .note,.summary .hint,.summary .message{font-size:.76rem;line-height:1.35}
 #quote-details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}
 #quote-details .line{display:flex;flex-direction:column;gap:1px;padding:4px 0;font-size:.75rem;line-height:1.25}
 #quote-details dd{text-align:left}
 .summary .build-info{padding:7px 10px;gap:2px;font-size:.76rem;line-height:1.3}
 .summary .actions{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .summary .actions>button,.summary .actions>.button{min-height:40px;padding:7px 8px;font-size:.8rem}
 .summary .actions>[data-order-link]{grid-column:1/-1;order:2;min-height:26px;padding:4px;background:transparent;border-color:transparent;text-decoration:underline;font-size:.74rem;color:var(--muted)}
 .summary .quote-tools{grid-column:1/-1;order:3;gap:6px}
 .summary .quote-tools button{min-height:35px;font-size:.75rem;padding:5px}
 .summary .actions>#share-url,.summary .actions>#cart-status{grid-column:1/-1;order:4}
 .workshop-gallery{grid-template-columns:minmax(0,1fr) clamp(58px,6vw,80px);gap:0 8px;padding:0 9px 8px;border-radius:12px}
 .workshop-gallery h2{grid-column:1/-1;padding:8px 2px;font-size:.9rem}
 .workshop-gallery figure{min-width:0}
 #workshop-image{width:100%;height:clamp(90px,18dvh,190px);aspect-ratio:auto;object-fit:contain;border-radius:6px}
 .workshop-gallery figcaption{padding:3px 2px 0;font-size:.68rem;line-height:1.2}
 .workshop-thumbs{display:grid;grid-template-rows:repeat(3,minmax(0,1fr));gap:4px;padding:0;align-content:stretch;min-height:0}
 .workshop-thumbs button{width:100%;height:100%;min-height:0;padding:2px}
 .workshop-thumbs img{width:100%;height:100%;max-height:calc(clamp(90px,18dvh,190px)/3 - 4px);aspect-ratio:auto;object-fit:contain}
}
@media screen and (min-width:1025px) and (max-height:850px){
 .store-header{padding-block:7px}
 .brand img{width:clamp(110px,11vw,150px)}
 .intro h1{font-size:clamp(1.8rem,2.7vw,2.4rem)}
 .intro{margin-bottom:10px}
 .summary{padding:11px;gap:7px}
 .summary .actions>button,.summary .actions>.button{min-height:35px}
 .summary .actions>[data-order-link]{min-height:24px}
 .summary .quote-tools button{min-height:32px}
 #workshop-image{height:clamp(80px,13dvh,115px)}
 .workshop-thumbs img{max-height:calc(clamp(80px,13dvh,115px)/3 - 4px)}
}
/* Very short screens must retain access to all information via normal page scrolling. */
@media screen and (min-width:1025px) and (max-height:650px){.results{position:static}}

/* Full-width stacked purchase actions and a gallery fitted to the available viewport. */
.summary .actions{grid-template-columns:minmax(0,1fr);gap:7px}
.summary .actions>button,.summary .actions>.button{width:100%;min-height:44px}
@media screen and (min-width:1025px){
 .summary .actions{grid-template-columns:minmax(0,1fr);gap:6px}
 .summary .actions>button,.summary .actions>.button{min-height:38px;font-size:.82rem}
 .summary .actions>[data-order-link]{order:0;min-height:34px;padding:6px 8px;background:#242833;border-color:#535a67;text-decoration:none;color:var(--text)}
 .summary .actions>#cart-status{order:4}
 #workshop-image{height:var(--gallery-height,clamp(100px,24dvh,300px))}
 .workshop-thumbs{grid-template-rows:repeat(3,minmax(0,1fr));height:var(--gallery-height,clamp(100px,24dvh,300px))}
 .workshop-thumbs img{max-height:100%;object-fit:contain}
}
`;
