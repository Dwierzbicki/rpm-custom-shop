import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const load=(name,deps={})=>{
 const mod={exports:{}};
 const source=fs.readFileSync(new URL('../app/lib/'+name+'.ts',import.meta.url),'utf8');
 new Function('exports','module','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod,n=>{if(n in deps)return deps[n];throw Error('Unexpected dependency '+n)});
 return mod.exports;
};
const {generateDescription,profiles,descriptionSkipReason}=load('rpm-description-engine');
const row=(name,cat=['Łączniki silikonowe'])=>({sku:'TEST',name,target_category:cat,mapping_status:'exact'});
test('silicone description includes explicit dimensions and angle, not invented pressure or material grade',()=>{
 const g=generateDescription(row('Kolanko silikonowe 45° 45mm Czerwony'),'silicone');
 assert.ok(g);assert.match(g.description,/45°/);assert.match(g.description,/45mm/);assert.match(g.description,/Czerwony/);
 assert.doesNotMatch(g.description,/\d+ bar|°C|warstw/);
});
test('unknown or mismapped products and missing facts are skipped',()=>{
 assert.equal(generateDescription(row('Adapter kolanka 45mm'),'silicone'),null);
 assert.equal(generateDescription(row('Kolanko silikonowe'),'silicone'),null);
 assert.equal(generateDescription({...row('Kolanko silikonowe 45mm'),mapping_status:'parent_review'},'silicone'),null);
 assert.equal(generateDescription(row('Kolanko silikonowe 45mm',['Hamulce i koła']),'silicone'),null);
 assert.equal(profiles.length,12);
});
test('two unrelated dimensions are not mislabeled as inlet diameter',()=>{
 const g=generateDescription(row('Kolanko silikonowe 45° 45mm 60mm'),'silicone');
 assert.ok(g);assert.equal(g.facts.some(x=>x.label.includes('Wymiar')),false);
});
test('turbo model does not assert boost, power or flange',()=>{
 const g=generateDescription(row('Turbosprężarka PSR 3076',['Turbosprężarki tuningowe']),'turbo');
 assert.ok(g);assert.match(g.description,/PSR 3076/);assert.doesNotMatch(g.description,/\d+ KM|T3|T4/);
});
const {compareFeedHeaders}=load('fmic-feed-history',{'./db':{}});
test('metadata comparison never claims unchanged contents without comparable marker',()=>{
 assert.equal(compareFeedHeaders(undefined,{etag:'x',lastModified:null}),'no-baseline');
 assert.equal(compareFeedHeaders({etag:'x',last_modified:null},{etag:'y',lastModified:null}),'changed-marker');
 assert.equal(compareFeedHeaders({etag:null,last_modified:null},{etag:null,lastModified:null}),'unknown');
 assert.equal(compareFeedHeaders({etag:'x',last_modified:null},{etag:'x',lastModified:null}),'same-marker');
});

test('brand-prefixed products use meaningful variant-specific copy',()=>{
 const g=generateDescription(row('FMIC.EU Kolanko silikonowe 45° 45mm Czerwony'),'silicone');
 assert.ok(g);assert.match(g.description,/omijaniu elementów w komorze silnika/);
 assert.doesNotMatch(g.description,/Element silikonowy do wykonania połączenia przewodów/);
 assert.equal(generateDescription(row('FMIC.EU Adapter kolanka 45mm'),'silicone'),null);
 assert.equal(descriptionSkipReason(row('FMIC.EU Adapter kolanka 45mm'),'silicone'),'accessory');
 assert.equal(descriptionSkipReason(row('Kolanko silikonowe'),'silicone'),'missing-facts');
});
test('reducer copy describes its actual form without guessing pressure rating',()=>{
 const g=generateDescription(row('Redukcja silikonowa 63/51mm'),'silicone');
 assert.ok(g);assert.match(g.description,/różnych średnicach/);
 assert.match(g.description,/63\/51/);
 assert.doesNotMatch(g.description,/\d+ bar/);
});
