import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const parse=path=>ts.createSourceFile(path,readFileSync(new URL('../'+path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
const imports=source=>source.statements.filter(ts.isImportDeclaration).map(node=>node.moduleSpecifier.text);
const visit=(node,match)=>match(node)||node.getChildren().some(child=>visit(child,match));
test('home controller does not statically import cart line renderer or guide PDF implementation',()=>{
 const storefront=parse('app/Storefront.tsx');
 const hook=parse('app/components/storefront/hooks/usePowerGuides.ts');
 const guide=parse('app/components/storefront/PowerGuidesView.tsx');
 assert.ok(!imports(storefront).some(p=>p.endsWith('/CartLineList')));
 assert.ok(![...imports(storefront),...imports(hook)].some(p=>p.endsWith('/power-guide-pdf')));
 assert.ok(imports(guide).some(p=>p.endsWith('/power-guide-pdf')));
 for(const module of ['CartLineList','PowerGuidesView']){
  assert.ok(visit(storefront,node=>ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword&&node.arguments[0]?.text?.endsWith('/'+module)),module+' must remain a lazy import');
 }
 assert.ok(visit(guide,node=>ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==='openPowerGuidePdf'));
});
