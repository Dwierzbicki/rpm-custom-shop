export const styles=`
:root{color-scheme:dark;--text:#f4f5f7;--muted:#b9c3cf;--edge:#414956;--surface:#191d25;--accent:#f0526c;--red:#af1838;font:16px/1.5 system-ui,sans-serif}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#0d1015;color:var(--text)}
a{color:inherit;text-underline-offset:.2em}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #ff91a2;outline-offset:3px}
nav,.hero,.workspace,footer{max-width:1180px;margin:auto;padding-inline:clamp(16px,4vw,36px)}
nav{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:64px}
.brand{font-weight:850;font-style:italic;letter-spacing:.04em;text-decoration:none}
nav a:last-child,footer a{color:var(--muted)}
.hero{display:grid;grid-template-columns:1fr .9fr;gap:26px;align-items:center;margin-top:8px;margin-bottom:26px}
.hero>div{padding-block:clamp(12px,4vw,54px)}
.hero figure{margin:0;height:100%;min-height:205px;border:1px solid var(--edge);border-radius:8px;overflow:hidden;background:#171c24;display:grid;place-items:center}
.hero img{height:100%;width:100%;aspect-ratio:1.75;object-fit:cover;max-height:340px}
.eyebrow{font-size:.77rem;letter-spacing:.14em;color:#ff8599;font-weight:750}
h1,h2,p{margin:0}
h1{font-size:clamp(2rem,4.6vw,4.4rem);line-height:1.02;letter-spacing:-.045em;font-style:italic;margin:10px 0 15px}
h2{font-size:1.2rem;line-height:1.3}
.hero p,.hint,.note{color:var(--muted)}
.workspace{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}
.panel{display:grid;gap:15px;padding:clamp(14px,2.4vw,23px);border:1px solid var(--edge);border-radius:8px;background:var(--surface);min-width:0}
.panel + .panel{margin-top:14px}
.summary{border-top:2px solid var(--accent)}
.tabs,.actions{display:flex;flex-wrap:wrap;gap:8px}
.tabs a,.button,button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 13px;border:1px solid #586372;border-radius:6px;background:#232a34;color:var(--text);font:inherit;font-weight:650;text-align:center;text-decoration:none;cursor:pointer}
.tabs a[aria-current],.button:hover,button:hover{border-color:var(--accent)}
.primary{background:var(--red);border-color:#e34259}
.primary:hover{background:#ca2345}
.fields{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}
label{display:grid;gap:5px;font-weight:650}
input,select{width:100%;min-width:0;min-height:44px;border:1px solid #606d7b;border-radius:6px;background:#101319;color:var(--text);padding:7px 10px;font:inherit}
input{font-size:.88rem}
dl{margin:0}
.line{display:grid;grid-template-columns:.9fr 1.1fr;gap:8px;border-top:1px solid var(--edge);padding:8px 0;font-size:.93rem}
dt{color:var(--muted)}
dd{margin:0;text-align:right;overflow-wrap:anywhere}
.price{font-weight:850;font-size:clamp(1.35rem,3vw,2.25rem);line-height:1.15}
.hint,.note,.message{font-size:.9rem}
.message{border-left:3px solid #f4bb72;padding-left:9px;color:#ffd9a8}
footer{padding-block:28px;font-size:.85rem}
@media(max-width:750px){
 .hero,.workspace{grid-template-columns:1fr;gap:12px}
 .hero figure{min-height:0}
 .hero figure.placeholder{display:none}
 .hero img{max-height:208px}
 .hero>div{padding-block:8px 4px}
}
@media(max-width:450px){
 .fields{grid-template-columns:1fr}
 .tabs a{flex:1}
}
`;
