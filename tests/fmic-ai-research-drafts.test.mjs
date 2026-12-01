import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const load=(name,deps={})=>{
 const mod={exports:{}};
 const src=fs.readFileSync(new URL('../app/lib/'+name+'.ts',import.meta.url),'utf8');
 new Function('exports','module','require',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod,n=>{if(n in deps)return deps[n];throw Error(n)});
 return mod.exports;
};
const engine=load('rpm-description-engine');
const {researchRequest,parseResearchResponse,researchLimit}=load('fmic-ai-research-drafts',{'./rpm-description-engine':engine,'./product-intelligence':load('product-intelligence')});
test('research must run and is bounded',()=>{
 const r=researchRequest({sku:'TEST',name:'Kolanko silikonowe 45° 45mm Czerwony',target_category:['Łączniki silikonowe'],mapping_status:'exact',brand:null,mpn:null,ean:null});
 assert.equal(researchLimit,10);assert.equal(r.tool_choice,'required');assert.equal(r.tools[0].type,'web_search');assert.equal(r.max_tool_calls,4);assert.equal(r.store,false);assert.match(r.input,/45mm/);
});
const description='Kolanko silikonowe umożliwia zmianę kierunku orurowania podczas projektowania przebiegu przewodów.';
const specs={fields:[{key:'bend',value:'45°',sourceUrl:'https://manufacturer.example/catalog'}],oe:[],fitment:[],contents:[],notes:[]};
const response=(desc=description,annotations=[{type:'url_citation',url:'https://manufacturer.example/catalog',title:'Katalog'}])=>({status:'completed',usage:{input_tokens:100,output_tokens:200},output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'OPIS_RPM\n'+desc+'\nRAPORT_ZRODEL\nZgodność wymaga ręcznego sprawdzenia.\nSPECYFIKACJA_JSON\n'+JSON.stringify(specs),annotations}]}]});
test('cited search output becomes review only, with separate report',()=>{
 const result=parseResearchResponse(response());
 assert.equal(result.phase,'review');assert.equal(result.intro,description);assert.match(result.description,/Kąt: 45°/);assert.equal(result.intelligence.fields[0].sourceUrl,'https://manufacturer.example/catalog');assert.match(result.report,/ręcznego/);assert.equal(result.sources.length,1);assert.equal(result.inputTokens,100);
});
test('uncited, non-search, unparseable and unsafe outputs are rejected',()=>{
 assert.equal(parseResearchResponse(response(description,[])).phase,'rejected');
 assert.equal(parseResearchResponse({...response(),output:response().output.slice(1)}).phase,'rejected');
 assert.equal(parseResearchResponse(response(description+' https://example.com')).phase,'rejected');
 assert.equal(parseResearchResponse(response('BRAK_DANYCH')).phase,'rejected');
 assert.equal(parseResearchResponse(response(description,[{type:'url_citation',url:'javascript:alert(1)'}])).phase,'rejected');
});

test('structured bushing data preserves distinct quantities, hardness and exact OE/fitment',()=>{
 const sourceUrl='https://manufacturer.example/021927a';
 const {parseIntelligence,intelligenceTechnical,intelligenceText}=load('product-intelligence');
 const fixture={
  fields:[
   {key:'hardness',value:'90 ShA',sourceUrl},
   {key:'material',value:'PUR / PU',sourceUrl},
   {key:'package_quantity',value:'1 szt.',sourceUrl},
   {key:'vehicle_quantity',value:'2 szt.',sourceUrl},
   {key:'diagram',value:'D0207',sourceUrl}
  ],
  oe:[{value:'8D0511247',sourceUrl}],
  fitment:[{value:'Audi 80 B4 1992–1996 Quattro',sourceUrl},{value:'Audi A4 B5 1995–2001 Quattro',sourceUrl}],
  contents:[{value:'Smar',sourceUrl}],
  notes:[{value:'Wersja 80 ShA może pogorszyć prowadzenie według opisu dostawcy.',sourceUrl}]
 };
 const data=parseIntelligence(fixture,[sourceUrl]);
 assert.ok(data);
 assert.equal(data.fields.find(f=>f.key==='package_quantity').value,'1 szt.');
 assert.equal(data.fields.find(f=>f.key==='vehicle_quantity').value,'2 szt.');
 assert.equal(data.fitment.length,2);
 const publicData=intelligenceTechnical('Opis tulei',data);
 assert.equal(publicData.fields.length,5);
 assert.match(publicData.intro,/8D0511247/);
 assert.doesNotMatch(publicData.intro,/Dane techniczne:/);
 assert.doesNotMatch(JSON.stringify(publicData),/manufacturer\.example|sourceUrl/);
 assert.match(intelligenceText(data),/Liczba sztuk na samochód: 2 szt\./);
 assert.equal(parseIntelligence(fixture,[]),null);
 assert.equal(parseIntelligence({...fixture,fields:[...fixture.fields,{key:'hardness',value:'80 ShA',sourceUrl}]},[sourceUrl]),null);
 assert.equal(parseIntelligence({...fixture,fields:[{key:'__proto__',value:'x',sourceUrl}]},[sourceUrl]),null);
});
