import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

test('el paquete portable no toca el DOM antes de DOMContentLoaded y contiene todos los recursos', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  execFileSync(process.execPath, ['scripts/build-portable.mjs'], { cwd: root, stdio: 'pipe' });
  const html = readFileSync(new URL('../Nodo.html', import.meta.url), 'utf8');
  assert.equal(/<script\b[^>]*\bsrc=/.test(html), false);
  assert.equal(/<link\b[^>]*\bhref=['"](?:\.\/)?styles\.css/.test(html), false);
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, 'Debe contener un script completo');
  let boot = null;
  vm.runInNewContext(match[1], {
    document: {
      readyState: 'loading',
      addEventListener(name, callback, options) {
        assert.equal(name, 'DOMContentLoaded');
        assert.equal(options.once, true);
        boot = callback;
      },
    },
  });
  assert.equal(typeof boot, 'function');
});
