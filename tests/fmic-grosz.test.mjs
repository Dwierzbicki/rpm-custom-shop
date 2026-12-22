import {compareCatalog} from '../scripts/fmic-preview.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

test('FMIC XML rounds prices to grosz, including half and sub-zloty values',()=>{
 const result=spawnSync(process.env.PYTHON_BIN||'python3',['-I','-c',`
import runpy
price=runpy.run_path('scripts/fmic-feed-inspect.py')['proposed_gross']
for amount,expected in [('0.50','0.48'),('0.51','0.48'),('99','94.05'),('1099.01','1044.06'),('10.10','9.60'),('117999','112099.05')]:
    assert price(amount)==expected, (amount,price(amount))
assert price('0.01','99.99')=='0.01'
assert price('100','5.55')=='94.45'
assert price('50.23','0')=='50.23'
`],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||String(result.error));
});

test('FMIC streaming XML and price preview agree at half a grosz',()=>{
 const input='<rss xmlns:g="http://base.google.com/ns/1.0"><channel><item><g:id>TEST</g:id><title>Test</title><g:availability>in stock</g:availability><g:price>0.50 PLN</g:price></item></channel></rss>';
 const result=spawnSync(process.env.PYTHON_BIN||'python3',['scripts/fmic-feed-inspect.py','-','--jsonl','--discount','5.00'],{input,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||String(result.error));
 const row=JSON.parse(result.stdout);
 assert.equal(row.source_price,'0.50');
 assert.equal(row.proposed_gross,'0.48');
 assert.equal(JSON.parse(result.stderr).rounding,'half_up_0.01_pln');
 const preview=compareCatalog([{sku:'TEST',proposed_gross:'1.00',available:true}]);
 preview.accept(row);
 assert.equal(preview.summary().changes.decreased,1);
});
