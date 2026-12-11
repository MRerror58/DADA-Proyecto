import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative, sep } from 'node:path';
import vm from 'node:vm';

// Empaquetador de los módulos nombrados de este proyecto, sin dependencias.
// Conserva cada módulo en su propio cierre. No usa eval ni reescribe algoritmos.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const modules = new Map();
const visiting = new Set();
const ordered = [];
function moduleKey(path) { return relative(root, path).split(sep).join('/'); }
async function collect(path) {
  if (modules.has(path)) return;
  if (visiting.has(path)) throw new Error('El paquete portátil no admite imports circulares.');
  if (!path.startsWith(root + sep)) throw new Error('Import fuera del proyecto.');
  visiting.add(path);
  let source = await readFile(path, 'utf8');
  const imports = [...source.matchAll(/^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"];?\s*$/gm)];
  for (const match of imports) {
    if (!match[2].startsWith('.')) throw new Error('Solo se admiten módulos locales.');
    const dependency = resolve(dirname(path), match[2]);
    await collect(dependency);
    const bindings = match[1].trim().replace(/\s+as\s+/g, ': ');
    source = source.replace(match[0], `\nconst { ${bindings} } = __nodoModules[${JSON.stringify(moduleKey(dependency))}];\n`);
  }
  const exported = [];
  source = source.replace(/^export\s+((?:async\s+)?function|class|const|let|var)\s+([\w$]+)/gm,
    (_, kind, name) => { exported.push(name); return `${kind} ${name}`; });
  source = source.replace(/^export\s*\{([^}]+)\};?\s*$/gm, (_, names) => {
    for (const name of names.split(',')) exported.push(name.trim().replace(/\s+as\s+/, ': '));
    return '';
  });
  if (/^\s*(import|export)\b/m.test(source)) throw new Error(`Import/export no soportado en ${moduleKey(path)}`);
  const wrapper = `// ${moduleKey(path)}\n__nodoModules[${JSON.stringify(moduleKey(path))}] = (() => {\n${source}\nreturn { ${exported.join(', ')} };\n})();`;
  modules.set(path, wrapper); ordered.push(path); visiting.delete(path);
}
await collect(resolve(root, 'src/app.js'));
// La entrada modular está en <head>. El script inline necesita esperar al DOM,
// porque los scripts clásicos no tienen el aplazamiento automático de los módulos.
const script = `(function () {\n'use strict';\nfunction bootNodo() {\nconst __nodoModules = Object.create(null);\n${ordered.map(p => modules.get(p)).join('\n\n')}\n}\nif (document.readyState === 'loading') {\ndocument.addEventListener('DOMContentLoaded', bootNodo, { once: true });\n} else { bootNodo(); }\n})();`;
new vm.Script(script, { filename: 'Nodo.html:inline' });
let html = await readFile(resolve(root, 'index.html'), 'utf8');
const css = await readFile(resolve(root, 'styles.css'), 'utf8');
const cssLink = /<link\b[^>]*\bhref=['"](?:\.\/)?styles\.css['"][^>]*>/i;
const moduleScript = /<script\b[^>]*\bsrc=['"](?:\.\/)?src\/app\.js['"][^>]*>\s*<\/script>/i;
if (!cssLink.test(html) || !moduleScript.test(html)) throw new Error('No se encontraron las entradas CSS y JS esperadas.');
html = html.replace(cssLink, () => `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`);
html = html.replace(moduleScript, () => `<script>\n${script.replace(/<\/script/gi, '<\\/script')}\n</script>`);
html = '<!-- Archivo portátil generado a partir de src/. Editar las fuentes y ejecutar npm run portable. -->\n' + html;
await writeFile(resolve(root, 'Nodo.html'), html);
console.log(`Nodo.html generado: ${ordered.length} módulos, ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB. Puede abrirse directamente en el navegador.`);
