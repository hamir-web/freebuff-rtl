import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../src/rtl-core.js', import.meta.url), 'utf8');
const sandbox = { module: { exports: {} }, exports: {} };
vm.runInNewContext(code, sandbox);
const core = sandbox.module.exports;

test('classifies Persian text as rtl', () => {
  assert.equal(core.classify('سلام دنیا'), 'rtl');
});

test('classifies English text as neutral', () => {
  assert.equal(core.classify('Hello world'), 'neutral');
});

test('Persian dominates a sentence that starts with an English word', () => {
  assert.equal(core.classify('capy را باز کن'), 'rtl');
});

test('Latin-dominant text stays ltr', () => {
  assert.equal(core.classify('سلام hello world'), 'ltr');
});
