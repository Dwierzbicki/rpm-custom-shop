import test from 'node:test';
import assert from 'node:assert/strict';
import {readItbTransfer} from '../app/cam-studio/itb-transfer.mjs';
test('invalid transfer identifiers are rejected before browser storage access',async()=>{await assert.rejects(readItbTransfer('bad'),/identyfikator/);});
