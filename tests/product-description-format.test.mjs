import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const mod={exports:{}};
const source=fs.readFileSync(new URL('../app/lib/product-description-format.ts',import.meta.url),'utf8');
new Function('exports','module',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod);
const {formatProductDescription,cleanProductDescription}=mod.exports;

test('flat FMIC ZRP copy: remove duplicate title and SKU and extract compact list',()=>{
 const name='Kute korbowody ZRP Toyota Supra 2JZ HD Series H-Beam R-TOY-006-H',sku='ZRP-R-TOY-006-H';
 const raw=name+' - '+sku+' - Kute korbowody ze stali 4340. Każdy korbowód zawiera śruby ARP 2000. Cechy techniczne korbowodów ZRP: -Dwuetapowy proces kucia -Śrutowanie dla lepszej trwałości -Kontrola Magnaflux -Obróbka CNC';
 const result=formatProductDescription(raw,name,sku);
 assert.equal(result[0].text,'Kute korbowody ze stali 4340. Każdy korbowód zawiera śruby ARP 2000.');
 assert.equal(result[1].text,'Cechy techniczne korbowodów ZRP');
 assert.deepEqual(result[2],{kind:'list',items:['Dwuetapowy proces kucia','Śrutowanie dla lepszej trwałości','Kontrola Magnaflux','Obróbka CNC']});
});
test('preserve dimensions, technical compounds and source prose',()=>{
 const raw='Zastosowanie: -Profil H-Beam -Gwint M12-1.5 -Zakres 0-10 bar -Wydajność 2.5 l/min';
 const blocks=formatProductDescription(raw);
 assert.deepEqual(blocks[1].items,['Profil H-Beam','Gwint M12-1.5','Zakres 0-10 bar','Wydajność 2.5 l/min']);
 assert.equal(cleanProductDescription('Produkt - H-Beam - stal 4340','Produkt','ABC'),'Produkt - H-Beam - stal 4340');
});
test('retain manual multiline copy and plain single paragraph',()=>{
 assert.deepEqual(formatProductDescription('Wykonano ze stali 4340.'),[{kind:'paragraph',text:'Wykonano ze stali 4340.'}]);
 const blocks=formatProductDescription('Opis ogólny.\n\nZawartość zestawu:\n- kolektor\n- uszczelka');
 assert.equal(blocks[0].text,'Opis ogólny.');
 assert.equal(blocks[1].kind,'heading');
 assert.deepEqual(blocks[2].items,['kolektor','uszczelka']);
});
test('empty source stays empty, no manufactured specifications',()=>{
 assert.deepEqual(formatProductDescription(' \n '),[]);
});

test('explicit sections stay separate from collapsible prose and preserve every value',()=>{
 const {splitDescriptionSections,specificationRows}=mod.exports;
 const blocks=formatProductDescription('Opis tulei.\n\nDane techniczne:\n- Twardość: 90 ShA\n- Materiał: PUR / PU\n- Liczba sztuk w opakowaniu: 1\n\nNumery OE:\n- 8D0511247\n\nKompatybilność:\n- Audi 80 B4 1992–1996 Quattro\n- Audi A4 B5 1995–2001 Quattro\n\nUwagi techniczne:\n- Wyłącznie wersja 90 ShA.');
 const result=splitDescriptionSections(blocks);
 assert.deepEqual(result.narrative,[{kind:'paragraph',text:'Opis tulei.'}]);
 assert.deepEqual(result.sections.map(s=>s.kind),['specs','oe','fitment','notes']);
 assert.equal(specificationRows(result.sections[0].items)[0].value,'90 ShA');
 assert.equal(result.sections[2].items.length,2);
 assert.equal(specificationRows(['Opis bez etykiety']),null);
});
test('unstructured sections and unknown headings remain in narrative',()=>{
 const {splitDescriptionSections}=mod.exports;
 const blocks=formatProductDescription('Kompatybilność:\nZależy od wersji silnika.');
 assert.deepEqual(splitDescriptionSections(blocks),{narrative:blocks,sections:[]});
});


test('only identical labelled values are deduplicated across specifications',()=>{
 const {splitDescriptionSections,withoutDisplayedSpecifications,sectionSpecificationFacts,sameDisplayFact}=mod.exports;
 const sections=splitDescriptionSections(formatProductDescription('Dane techniczne:\n- EAN: 4260666647230\n- Numer producenta: 165_2002_0131\n- Rozmiar: 41 x 41 cm\n- Gramatura: 350 g/m²')).sections;
 assert.ok(sameDisplayFact({label:'Numer katalogowy (MPN)',value:'165_2002_0131'},sectionSpecificationFacts(sections)[1]));
 const result=withoutDisplayedSpecifications(sections,[{key:'ean',label:'Kod EAN',value:'4260666647230'},{label:'Gramatura',value:'400 g/m²'}]);
 assert.deepEqual(result[0].items,['Numer producenta: 165_2002_0131','Rozmiar: 41 x 41 cm','Gramatura: 350 g/m²']);
 assert.equal(sections[0].items.length,4);
 assert.equal(sameDisplayFact({label:'EAN',value:'00123'},{label:'EAN',value:'123'}),false);
});
test('routine care notes use neutral styling and explicit cautions remain warnings',()=>{
 const {isCautionNote}=mod.exports;
 assert.equal(isCautionNote('Instrukcja pielęgnacji: prać przed pierwszym użyciem; maks. 40°C.'),false);
 assert.equal(isCautionNote('UWAGA! Nie stosować na gorącej powierzchni.'),true);
 assert.equal(isCautionNote('Produkt przeznaczony wyłącznie do wskazanego zastosowania.'),true);
});
test('short descriptions need no read-more control',()=>{
 const {storefrontDescriptionPreview}=mod.exports;
 const blocks=formatProductDescription('Ręcznik z mikrofibry do detailingu samochodowego.\n\nPrzed pierwszym użyciem należy go wyprać.');
 assert.deepEqual(storefrontDescriptionPreview(blocks),{blocks,expandable:false});
});


test('PDP prose uses a common width and type style for every paragraph',()=>{
 const css=fs.readFileSync(new URL('../app/styles/fmic-product-final-overrides.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/\.rpm-description-lead\{[^}]*max-width:85ch/);
 assert.match(css,/\.rpm-pdp-feature-description \.rpm-description-formatted p\{max-width:none;width:100%;font-size:inherit;font-weight:400;line-height:inherit;color:inherit\}/);
});
