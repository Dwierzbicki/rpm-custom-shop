import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/motolab-tools.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {motoLabReturnPath,MOTOLAB_TOOLS,authReturnPath,authPageHref}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('all MotoLab tool roots and internal subpaths are accepted',()=>{
 for(const tool of MOTOLAB_TOOLS){assert.equal(motoLabReturnPath(tool.href),tool.href);assert.equal(motoLabReturnPath(tool.href+'/project?x=1'),tool.href+'/project?x=1')}
 assert.equal(motoLabReturnPath('/cam-studio'),'/cam-studio');
});
test('external, unrelated and ambiguous return paths are rejected',()=>{
 for(const value of [null,'','https://evil.example','//evil.example','/\\evil.example','/account','/admin','/itb-designer-other','/itb-designer/../admin','/itb-designer/%2e%2e/admin','/itb-designer\n'])assert.equal(motoLabReturnPath(value),null,String(value));
});

test('auth links preserve a single validated destination without nesting or open redirects',()=>{
 for(const tool of MOTOLAB_TOOLS){const target=tool.href+'?x=1&y=2';for(const route of ['/login','/register','/forgot-password']){const link=new URL(authPageHref(route,target),'https://rpm.invalid');assert.equal(link.pathname,route);assert.equal(link.searchParams.get('next'),target);}}
 for(const v of [undefined,null,123,['/itb-designer'],'//evil.example','/admin','/itb-designer/'+ 'x'.repeat(2048)]){assert.equal(authReturnPath(v),null);assert.equal(authPageHref('/login',v),'/login');}
});

test('checkout preview is a precise permitted login return path',()=>{
 assert.equal(motoLabReturnPath('/motolab/access'),'/motolab/access');
 assert.equal(motoLabReturnPath('/motolab/access?period=365'),'/motolab/access?period=365');
 assert.equal(motoLabReturnPath('/motolab/access/other'),null);
 assert.equal(motoLabReturnPath('/motolab/access/../admin'),null);
});
