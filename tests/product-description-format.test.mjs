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
