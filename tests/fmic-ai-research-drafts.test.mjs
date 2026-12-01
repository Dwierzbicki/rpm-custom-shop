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
const {researchRequest,parseResearchResponse,researchLimit,researchArchive,recoverSavedResearch,writerRequest,parseWriterResponse,writerLimit}=load('fmic-ai-research-drafts',{'./rpm-description-engine':engine,'./product-intelligence':load('product-intelligence')});
test('research must run and is bounded',()=>{
 const r=researchRequest({sku:'TEST',name:'Kolanko silikonowe 45° 45mm Czerwony',target_category:['Łączniki silikonowe'],mapping_status:'exact',brand:null,mpn:null,ean:null});
 assert.equal(researchLimit,10);assert.equal(r.tool_choice,'required');assert.equal(r.tools[0].type,'web_search');assert.equal(r.max_tool_calls,2);assert.equal(r.model,'gpt-5.4-mini');assert.equal(r.store,false);assert.match(r.input,/45mm/);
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
 assert.equal(parseResearchResponse(response(description+' https://example.com')).phase,'specs');
 assert.equal(parseResearchResponse(response('BRAK_DANYCH')).phase,'specs');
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


test('a malformed or uncited row does not discard independently sourced parameters',()=>{
 const sourceUrl='https://manufacturer.example/catalog';
 const data=response(),fence=String.fromCharCode(96).repeat(3);
 data.output[1].content[0].text='## OPIS_RPM\n'+description+'\n**RAPORT_ZRODEL**\nRaport.\n## SPECYFIKACJA_JSON\n'+fence+'json\n'+JSON.stringify({...specs,fields:[
  {key:'bend',value:'45°',sourceUrl},
  {key:'bend',value:'45°',sourceUrl},
  {key:'hardness',value:'80 ShA',sourceUrl},
  {key:'hardness',value:'90 ShA',sourceUrl},
  {key:'material',value:'Silikon',sourceUrl:'https://uncited.example/'},
  {key:'unknown',value:'Niezidentyfikowane',sourceUrl}
 ]})+'\n'+fence;
 const result=parseResearchResponse(data);
 assert.equal(result.phase,'review');
 assert.equal(result.intelligence.fields.length,1);
 assert.equal(result.intelligence.fields[0].key,'bend');
 assert.match(result.diagnostic,/Sprzeczne wartości/);
 assert.match(result.diagnostic,/Pominięto nieprawidłowe pole/);
 assert.doesNotMatch(result.description,/80 ShA|90 ShA|Niezidentyfikowane/);
});
test('rejections expose specific reasons and preserve private report without publishable data',()=>{
 const missing=parseResearchResponse(response(description,[]));
 assert.equal(missing.phase,'rejected');
 assert.match(missing.diagnostic,/Brak cytowanych źródeł/);
 assert.equal(missing.description,'');
 const broken=response();
 broken.output[1].content[0].text='Raport bez wymaganych sekcji.';
 const result=parseResearchResponse(broken);
 assert.equal(result.phase,'rejected');
 assert.match(result.diagnostic,/Brak wymaganych sekcji/);
 assert.match(result.report,/Raport bez wymaganych sekcji/);
 const incomplete=parseResearchResponse({status:'incomplete',usage:{input_tokens:123,output_tokens:456}});
 assert.equal(incomplete.inputTokens,123);
 assert.match(incomplete.diagnostic,/Niepełna odpowiedź/);
});


test('archive preserves final response and citations without hidden reasoning or raw tool data',()=>{
 const original=response();
 original.output.push({type:'reasoning',summary:[{text:'PRIVATE-REASONING'}]});
 original.output[0].action={queries:['PRIVATE-TOOL-DATA']};
 const archive=researchArchive(original);
 assert.ok(archive);
 assert.doesNotMatch(JSON.stringify(archive),/PRIVATE-REASONING|PRIVATE-TOOL-DATA/);
 const recovered=recoverSavedResearch({phase:'rejected',archive});
 assert.equal(recovered.phase,'review');
 assert.equal(recovered.intelligence.fields[0].value,'45°');
 assert.equal(recoverSavedResearch({phase:'review',archive}),null);
});
test('historical recovery needs original section markers, stored citations and a completed search',()=>{
 const original=response();
 const report=original.output[1].content[0].text;
 const row={phase:'rejected',report,sources:[{url:'https://manufacturer.example/catalog',title:'Katalog'}],live:{searches:1},input_tokens:100,output_tokens:200};
 assert.equal(recoverSavedResearch(row).phase,'review');
 assert.equal(recoverSavedResearch({...row,live:{searches:0}}),null);
 assert.equal(recoverSavedResearch({...row,report:'Sam raport, bez oryginalnego opisu i JSON.'}),null);
 assert.equal(recoverSavedResearch({...row,sources:[]}),null);
});
test('real inline citation link can be removed from customer intro, unknown links remain rejected',()=>{
 const sourceUrl='https://manufacturer.example/catalog';
 const result=parseResearchResponse(response(description+' ([Katalog]('+sourceUrl+'))'));
 assert.equal(result.phase,'review');
 assert.doesNotMatch(result.description,/https:\/\//);
 assert.equal(parseResearchResponse(response(description+' [Inne źródło](https://unknown.example/)')).phase,'specs');
});
test('research recovery action has no paid API path and diagnostics reach the main result view',()=>{
 const route=fs.readFileSync(new URL('../app/api/admin/suppliers/fmic/ai-research-drafts/route.ts',import.meta.url),'utf8');
 const block=route.slice(route.indexOf("if(action==='recover')"),route.indexOf("if(action==='write')"));
 assert.match(block,/recoverSavedResearch\(old\)/);
 assert.doesNotMatch(block,/fetch\(|RPM_CATALOG_AI_KEY/);
 assert.match(route,/live,(?:a\.)?diagnostic,\((?:a\.)?archive IS NOT NULL\) AS has_archive/);
});


test('new research-only output retains specification without generating a public description',()=>{
 const raw=response();
 raw.output[1].content[0].text='RAPORT_ZRODEL\nZgodność do kontroli.\nSPECYFIKACJA_JSON\n'+JSON.stringify(specs);
 const r=parseResearchResponse(raw);
 assert.equal(r.phase,'specs');assert.equal(r.description,'');assert.equal(r.intelligence.fields[0].value,'45°');
 assert.equal(recoverSavedResearch({phase:'rejected',archive:researchArchive(raw)}).phase,'specs');
});
test('writer only produces introduction, never repeats web research or modifies the evidence',()=>{
 const data=parseResearchResponse(response()).intelligence;
 const req=writerRequest({name:'Kolanko silikonowe 45°',brand:'',target_category:['Łączniki silikonowe']},data);
 assert.equal(writerLimit,5);assert.equal(req.tools,undefined);assert.equal(req.model,'gpt-5.4-mini');assert.equal(req.store,false);assert.equal(req.max_output_tokens,700);
 assert.doesNotMatch(req.input,/manufacturer\.example/);
 const output=intro=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({sufficient:true,intro})}]}]});
 const result=parseWriterResponse(output(description),data);
 assert.equal(result.ok,true);assert.match(result.description,/Kąt: 45°/);
 assert.equal(parseWriterResponse(output(description+' 5 bar'),data).ok,false);
 assert.equal(parseWriterResponse({status:'incomplete'},data).ok,false);
 assert.equal(data.fields[0].value,'45°');
});


test('internal research conflicts preserve evidence but prevent automatic public copy',()=>{
 const sourceUrl='https://manufacturer.example/catalog';
 const original=response();
 original.output[1].content[0].text='OPIS_RPM\n'+description+'\nRAPORT_ZRODEL\nKONFLIKT_NIEROZSTRZYGNIETY: otwór centrujący 106 i 110 mm.\nSPECYFIKACJA_JSON\n'+JSON.stringify({...specs,fields:[{key:'center_bore',value:'110 mm',sourceUrl}],notes:[{value:'Źródło porównawcze podaje 106 mm; wymaga ręcznej weryfikacji przed publikacją.',sourceUrl}]});
 const result=parseResearchResponse(original);
 assert.equal(result.phase,'specs');
 assert.equal(result.description,'');
 assert.equal(result.intelligence.fields[0].value,'110 mm');
 assert.equal(result.intelligence.notes.length,1);
 assert.match(result.diagnostic,/Nierozstrzygnięta/);
 const writer={status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({sufficient:true,intro:description})}]}]};
 assert.equal(parseWriterResponse(writer,result.intelligence).ok,false);
});
test('review guard does not hide normal customer technical notes',()=>{
 const {internalReviewLines,researchReviewIssues}=load('product-intelligence');
 assert.equal(internalReviewLines('Przed zakupem sprawdź średnicę piasty i zgodność z felgą.').length,0);
 assert.equal(researchReviewIssues({...specs,notes:[{value:'Używaj odpowiednich nakrętek montażowych.',sourceUrl:'https://manufacturer.example/catalog'}]}).length,0);
 assert.equal(internalReviewLines('Źródło porównawcze podaje 106 mm; wymaga ręcznej weryfikacji przed publikacją.').length,1);
});
test('manual publication requires documented resolution and writer checks conflicts before reserving',()=>{
 const editor=fs.readFileSync(new URL('../app/api/admin/suppliers/fmic/enrichment/route.ts',import.meta.url),'utf8');
 const route=fs.readFileSync(new URL('../app/api/admin/suppliers/fmic/ai-research-drafts/route.ts',import.meta.url),'utf8');
 assert.match(editor,/if\(published\)\{\s*if\(internalReviewLines\(description\)\.length\)/);
 assert.match(editor,/resolution\.length<20/);
 assert.match(editor,/research_resolution=EXCLUDED\.research_resolution/);
 assert.ok(route.indexOf('researchReviewIssues(checked,row.report)')<route.indexOf("INSERT INTO rpm_fmic_ai_writer_attempts(sku,state)"));
});


test('technical-first research does not require vehicle fitment or OE data',()=>{
 const r=researchRequest({sku:'TEST',name:'Kolanko silikonowe 45° 45mm Czerwony',target_category:['Łączniki silikonowe'],mapping_status:'exact',brand:null,mpn:null,ean:null});
 assert.match(r.instructions,/Brak danych dodatkowych nie jest błędem ani konfliktem/);
 assert.match(r.instructions,/Nie wykonuj dodatkowych wyszukiwań tylko dla rozszerzenia listy aut/);
 assert.match(r.instructions,/niezbędny warunek bezpiecznego doboru/);
 const raw=response();
 raw.output[1].content[0].text='RAPORT_ZRODEL\nZgodność produktu potwierdzona.\nSPECYFIKACJA_JSON\n'+JSON.stringify({fields:specs.fields});
 const result=parseResearchResponse(raw);
 assert.equal(result.phase,'specs');assert.equal(result.intelligence.fields[0].value,'45°');
 assert.deepEqual(result.intelligence.fitment,[]);assert.deepEqual(result.intelligence.oe,[]);
 assert.equal(result.diagnostic,'');
 const req=writerRequest({name:'Kolanko silikonowe 45°',brand:'',target_category:['Łączniki silikonowe']},result.intelligence);
 assert.match(req.instructions,/Brak listy samochodów, numerów OE lub zawartości zestawu nie jest powodem odrzucenia/);
 assert.equal(Object.hasOwn(JSON.parse(req.input),'fitment'),false);
});


test('complex components keep full research while all copy uses the mini model',()=>{
 const r=researchRequest({sku:'T',name:'Turbosprężarka Garrett GTX3076 A/R 0.82',target_category:['Turbosprężarki tuningowe'],mapping_status:'exact',brand:'Garrett',mpn:null,ean:null});
 assert.equal(r.model,'gpt-5.4');assert.equal(r.max_tool_calls,3);
 const unknown=researchRequest({sku:'X',name:'Nieznana część',target_category:['Łączniki silikonowe'],mapping_status:'exact',brand:null,mpn:null,ean:null});
 assert.equal(unknown.model,'gpt-5.4');
});
