import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AVLTree } from '../src/AVLTree.js';

// Aislamos búsquedas del dibujo, del guardado y del recorrido de todos los nodos.
const queryCount = 5000;
const rounds = 7;
const samples = [];
let seed = 20261211;
function random(n) { seed = (1664525 * seed + 1013904223) >>> 0; return seed % n; }
for (const size of [128, 1024, 8192, 32768]) {
  const tree = new AVLTree();
  for (let id = 1; id <= size; id++) tree.insert({ id });
  const queries = Array.from({ length: queryCount }, () => 1 + random(2 * size));
  let comparisons = 0; let maxComparisons = 0; let hits = 0;
  for (const id of queries) {
    if (tree.find(id)) hits++;
    comparisons += tree.lastOperation.comparisons;
    maxComparisons = Math.max(maxComparisons, tree.lastOperation.comparisons);
  }
  // Calentamiento antes de medir; los siete lotes tienen las mismas consultas.
  for (const id of queries) tree.find(id);
  const batches = [];
  for (let round = 0; round < rounds; round++) {
    const start = performance.now();
    for (const id of queries) tree.find(id);
    batches.push(performance.now() - start);
  }
  const medianMs = [...batches].sort((a, b) => a - b)[Math.floor(rounds / 2)];
  samples.push({ tasks: size, height: tree.root.height, queries: queryCount, hits,
    meanComparisons: comparisons / queryCount, maxComparisons,
    medianBatchMs: medianMs, meanMicrosecondsFromMedianBatch: medianMs * 1000 / queryCount,
    batchesMs: batches });
}
const result = {
  measuredAt: new Date().toISOString(), nodeVersion: process.version,
  platform: process.platform, arch: process.arch,
  method: 'IDs insertados en orden creciente; 5000 consultas deterministas por tamaño sobre IDs entre 1 y 2n. Un lote de calentamiento y mediana de siete lotes. Incluye instrumentación del recorrido; excluye GUI, persistencia y construcción.',
  interpretation: 'Los tiempos dependen del equipo y del runtime. Altura y comparaciones apoyan la explicación; las mediciones no demuestran por sí solas O(log n).',
  samples,
};
const directory = new URL('../resultados/', import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL('benchmark.json', directory), JSON.stringify(result, null, 2) + '\n');
console.table(samples.map(s => ({ n: s.tasks, altura: s.height, comparaciones_promedio: s.meanComparisons.toFixed(2),
  comparaciones_maximas: s.maxComparisons, ms_por_5000_busquedas: s.medianBatchMs.toFixed(3) })));
console.log(`Mediciones guardadas en ${fileURLToPath(new URL('benchmark.json', directory))}`);
