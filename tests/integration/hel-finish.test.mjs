import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {fmicSearchFacets,listingFacetExpression} from '../../app/lib/fmic-facets.ts';
import {en} from '../../app/lib/translations.ts';

const path=['Hamulce i koła','Przewody hamulcowe HEL'];
const facet=fmicSearchFacets(path).find(f=>f.key==='color');
const grouped=listingFacetExpression(facet,path,true);
const single=listingFacetExpression(facet,path,false);

test('HEL filter keeps reviewed finishes distinct and matches the exact vehicle variant',async()=>{
 const client=new pg.Client({connectionString:process.env.DATABASE_URL});
 await client.connect();
 try{
  const variants=[
   ['czarne','Czarny'],
   ['czerwone','Czerwony'],
   ['niebieskie','Niebieski'],
   ['różowe','Różowy'],
   ['białe','Biały'],
   ['zielone','Zielony'],
   ['żółte','Żółty'],
   ['pomarańczowe','Pomarańczowy'],
   ['fioletowe przezroczyste','Fioletowy przezroczysty'],
   ['czerwone przezroczyste','Czerwony przezroczysty'],
   ['niebieskie przezroczyste','Niebieski przezroczysty'],
   ['karbonowe przezroczyste','Karbon przezroczysty'],
   ['przezroczyste','Przezroczysty'],
  ];
  const rows=variants.map(([finish])=>['BMW Red Edition '+finish+' przewody hamulcowe HEL',null]);
  rows.push(['Fiat niebieskie przezroczyste przewody hamulcowe tylne 210mm HEL',null],
   ['Custom Red Edition przewody hamulcowe HEL',null],
   ['BMW czerwone przewody hamulcowe HEL','Przezroczysty']);
  const expected=variants.map(([,label])=>label);
  for(const label of expected)assert.ok(en[label],label);
  const query=async expr=>(await client.query(
   'SELECT '+expr+' AS finish FROM unnest($1::text[],$2::text[]) WITH ORDINALITY AS sample(name,variant_color,pos) CROSS JOIN (SELECT $3::text[] AS target_category) cat ORDER BY pos',
   [rows.map(r=>r[0]),rows.map(r=>r[1]),path])).rows.map(r=>r.finish);
  assert.deepEqual(await query(grouped),[...expected,'Niebieski przezroczysty',null,'Przezroczysty']);
  assert.deepEqual(await query(single),[...expected,'Niebieski przezroczysty',null,'Czerwony']);
  assert.ok(!single.includes('variant_color'));
  assert.equal(listingFacetExpression(facet,['Łączniki silikonowe'],true),facet.expression);
  assert.equal(listingFacetExpression(fmicSearchFacets(path)[0],path,true),fmicSearchFacets(path)[0].expression);
 }finally{await client.end()}
});
