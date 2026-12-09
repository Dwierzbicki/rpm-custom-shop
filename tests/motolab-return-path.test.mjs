import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/motolab-tools.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {motoLabReturnPath,MOTOLAB_TOOLS}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('all MotoLab tool roots and internal subpaths are accepted',()=>{
 for(const tool of MOTOLAB_TOOLS){assert.equal(motoLabReturnPath(tool.href),tool.href);assert.equal(motoLabReturnPath(tool.href+'/project?x=1'),tool.href+'/project?x=1')}
 assert.equal(motoLabReturnPath('/cam-studio'),'/cam-studio');
});
test('external, unrelated and ambiguous return paths are rejected',()=>{
 for(const value of [null,'','https://evil.example','//evil.example','/\\evil.example','/account','/admin','/itb-designer-other','/itb-designer/../admin','/itb-designer/%2e%2e/admin','/itb-designer\n'])assert.equal(motoLabReturnPath(value),null,String(value));
});
