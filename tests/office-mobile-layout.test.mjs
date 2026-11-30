import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../app/admin/office/office.module.css',import.meta.url),'utf8');
test('Office modal controls explicitly constrain native date/time widths and box sizing',()=>{
 const guard=css.slice(css.indexOf('/* Native iOS date/time controls'));
 assert.match(guard,/\.rpm-admin-shell\) \.office \.dialog :is\(input\[type=date\],input\[type=time\],input\[type=datetime-local\]\)\{[^}]*min-inline-size:0;inline-size:100%;max-inline-size:100%/);
 assert.match(guard,/box-sizing:border-box;min-width:0;max-width:100%;width:100%/);
 assert.match(guard,/::-webkit-date-and-time-value/);
 assert.match(guard,/@media\(max-width:700px\)\{[\s\S]*?\.office \.form\{grid-template-columns:minmax\(0,1fr\)\}/);
});
