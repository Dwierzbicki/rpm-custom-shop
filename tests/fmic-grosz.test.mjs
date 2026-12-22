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
