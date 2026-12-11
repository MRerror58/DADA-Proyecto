import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskManager } from '../src/TaskManager.js';
import { higherPriority } from '../src/MaxHeap.js';
import { getScenario, SCENARIOS } from '../src/scenarios.js';

function input(overrides = {}) {
  return { descripcion: 'Tarea de prueba', prioridad: 2, vencimiento: '2026-12-11', categoria: 'Universidad', ...overrides };
}

// Validador independiente: examina las relaciones, no vuelve a ejecutar algoritmos.
function assertSystem(manager) {
  const { heap, avl, size } = manager.snapshot();
  assert.equal(heap.length, size);
  assert.equal(avl.nodes.length, size);
  const heapIds = heap.map(t => t.id).sort((a, b) => a - b);
  assert.equal(new Set(heapIds).size, size);
  assert.deepEqual(avl.nodes.map(t => t.id).sort((a, b) => a - b), heapIds);
  assert.deepEqual(manager.listById().map(t => t.id), heapIds);
  heap.forEach((task, i) => {
    assert.equal(task.heapIndex, i);
    if (i > 0) assert.equal(higherPriority(task, heap[Math.floor((i - 1) / 2)]), false);
  });
  const nodes = new Map(avl.nodes.map(n => [n.id, n]));
  const visited = new Set();
  function walk(id, low = -Infinity, high = Infinity) {
    if (id === null) return 0;
    assert.ok(nodes.has(id), `Nodo ${id} debe existir`);
    assert.equal(visited.has(id), false, 'Un nodo no puede aparecer dos veces');
    assert.ok(id > low && id < high);
    visited.add(id);
    const node = nodes.get(id);
    const left = walk(node.leftId, low, id);
    const right = walk(node.rightId, id, high);
    assert.equal(node.height, 1 + Math.max(left, right));
    assert.equal(node.balance, left - right);
    assert.ok(Math.abs(node.balance) <= 1);
    return node.height;
  }
  walk(avl.rootId);
  assert.equal(visited.size, size);
  assert.equal(manager.peekNext()?.id ?? null, heap[0]?.id ?? null);
}

test('las altas se sincronizan y las extracciones respetan tres desempates', () => {
  const m = new TaskManager();
  for (const data of [input({ id: 1, prioridad: 1 }), input({ id: 2, prioridad: 3, vencimiento: '2026-12-12' }),
    input({ id: 3, prioridad: 3 }), input({ id: 4, prioridad: 3 }), input({ id: 5, prioridad: 2 })]) {
    assert.equal(m.add(data).ok, true); assertSystem(m);
  }
  const actual = [];
  while (m.size) { actual.push(m.completeNext().value.id); assertSystem(m); }
  assert.deepEqual(actual, [3, 4, 2, 5, 1]);
  assert.equal(m.completeNext().error.code, 'EMPTY_QUEUE');
});

test('completar por ID elimina raíz, nodo interno y último sin desincronizar', () => {
  const m = new TaskManager();
  for (let id = 1; id <= 24; id++) assert.equal(m.add(input({ id, prioridad: id % 3 + 1 })).ok, true);
  for (const id of [8, 1, 24, 12, 2, 7, 19]) {
    assert.equal(m.completeById(id).value.id, id);
    assert.equal(m.searchById(id).error.code, 'NOT_FOUND');
    assertSystem(m);
  }
});

test('editar aumenta o reduce prioridad; fecha cambia desempate y descripción no cambia ID', () => {
  const m = new TaskManager();
  m.add(input({ id: 1, prioridad: 1 })); m.add(input({ id: 2, prioridad: 2 }));
  assert.equal(m.update(1, { prioridad: 3 }).ok, true);
  assert.equal(m.peekNext().id, 1); assertSystem(m);
  m.update(1, { prioridad: 1 }); assert.equal(m.peekNext().id, 2); assertSystem(m);
  m.update(1, { prioridad: 2, vencimiento: '2026-12-10' });
  assert.equal(m.peekNext().id, 1);
  m.update(1, { descripcion: 'Descripción corregida', categoria: 'Personal' });
  assert.equal(m.searchById(1).value.descripcion, 'Descripción corregida'); assertSystem(m);
});

test('rechazos de datos, duplicados y edición de ID dejan intactas las tareas', () => {
  const m = new TaskManager(); m.add(input({ id: 20 }));
  const before = m.exportState();
  const bad = [input({ id: 20 }), input({ id: -1 }), input({ id: '21' }), input({ prioridad: '3' }),
    input({ descripcion: '   ' }), input({ descripcion: 'a'.repeat(241) }), input({ categoria: 'a'.repeat(61) }),
    input({ vencimiento: '2026-02-29' }), input({ vencimiento: '2026-04-31' }), input({ vencimiento: '0000-01-01' })];
  for (const row of bad) { assert.equal(m.add(row).ok, false); assert.deepEqual(m.exportState(), before); }
  for (const patch of [{ id: 99 }, { secuencia: 88 }, { heapIndex: 0 }, { prioridad: 8 }, {}]) {
    assert.equal(m.update(20, patch).ok, false); assert.deepEqual(m.exportState(), before);
  }
  assert.equal(m.update(999, { descripcion: 'Ausente' }).error.code, 'NOT_FOUND');
  assert.equal(m.completeById(999).error.code, 'NOT_FOUND');
  assert.equal(m.searchById(0).error.code, 'INVALID_INPUT'); assertSystem(m);
});

test('validación de fechas respeta siglos, años bisiestos y fechas anteriores', () => {
  const m = new TaskManager();
  assert.equal(m.add(input({ vencimiento: '2000-02-29' })).ok, true);
  assert.equal(m.add(input({ vencimiento: '1900-02-29' })).ok, false);
  assert.equal(m.add(input({ vencimiento: '2024-02-29' })).ok, true);
  assert.equal(m.add(input({ vencimiento: '0001-01-01' })).ok, true); assertSystem(m);
});

test('vistas y snapshots no dan acceso a las tareas internas', () => {
  const m = new TaskManager(); const task = m.add(input()).value;
  assert.throws(() => { task.prioridad = 99; }, TypeError);
  const snapshot = m.snapshot(); snapshot.heap[0].prioridad = 99; snapshot.avl.nodes[0].height = 99;
  snapshot.lastOperation.avl.visitedIds.push(999);
  assert.equal(m.peekNext().prioridad, 2); assertSystem(m);
});

test('persistencia conserva orden de llegada, edición y contadores aun después de completar', () => {
  const m = new TaskManager();
  m.add(input({ id: 500 })); m.add(input({ id: 2 })); m.add(input({ id: 3 }));
  m.completeById(500); m.update(2, { descripcion: 'Persistida' });
  const loaded = TaskManager.fromState(JSON.parse(JSON.stringify(m.exportState())));
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.value.listById(), m.listById());
  assert.equal(loaded.value.peekNext().id, 2);
  assert.equal(loaded.value.add(input()).value.id, 501);
  assert.deepEqual([loaded.value.completeNext().value.id, loaded.value.completeNext().value.id,
    loaded.value.completeNext().value.id], [2, 3, 501]); assertSystem(loaded.value);
});

test('datos guardados corruptos o duplicados no se aceptan', () => {
  const m = new TaskManager(); m.add(input()); m.add(input());
  const good = m.exportState();
  const cases = [null, [], {}, { ...good, schemaVersion: 7 }, { ...good, nextId: 1 }, { ...good, nextSequence: 0 },
    { ...good, tasks: [good.tasks[0], good.tasks[0]] },
    { ...good, tasks: [{ ...good.tasks[0], vencimiento: '2026-02-30' }] },
    { ...good, tasks: [{ ...good.tasks[0], secuencia: -1 }] }];
  for (const bad of cases) assert.equal(TaskManager.fromState(bad).ok, false);
  assert.deepEqual(m.exportState(), good); assertSystem(m);
});

test('operaciones mezcladas coinciden con un modelo independiente y conservan invariantes', () => {
  const m = new TaskManager(); const reference = new Map();
  let state = 5127; let seq = 0;
  function rand(n) { state = (1664525 * state + 1013904223) >>> 0; return state % n; }
  function expectedNext() { return [...reference.values()].sort((a, b) => b.prioridad - a.prioridad ||
    a.vencimiento.localeCompare(b.vencimiento) || a.secuencia - b.secuencia)[0]; }
  for (let step = 0; step < 400; step++) {
    const choice = rand(10);
    if (choice < 5 || !reference.size) {
      const data = input({ prioridad: rand(3) + 1, vencimiento: `2026-12-${10 + rand(9)}` });
      const result = m.add(data); assert.equal(result.ok, true);
      reference.set(result.value.id, { ...result.value, secuencia: seq++ });
    } else if (choice < 7) {
      const ids = [...reference.keys()]; const id = ids[rand(ids.length)];
      const patch = { prioridad: rand(3) + 1, vencimiento: `2026-12-${10 + rand(9)}` };
      assert.equal(m.update(id, patch).ok, true); Object.assign(reference.get(id), patch);
    } else if (choice < 9) {
      const id = expectedNext().id; assert.equal(m.completeNext().value.id, id); reference.delete(id);
    } else {
      const ids = [...reference.keys()]; const id = ids[rand(ids.length)];
      assert.equal(m.completeById(id).value.id, id); reference.delete(id);
    }
    assertSystem(m);
    assert.equal(m.peekNext()?.id ?? null, expectedNext()?.id ?? null);
    assert.equal(m.size, reference.size);
  }
});

test('los ejemplos de rotaciones producen raíz 20 y métricas de giros reales', () => {
  assert.equal(SCENARIOS.length, 5);
  for (const name of ['LL', 'RR', 'LR', 'RL']) {
    const m = new TaskManager(); for (const t of getScenario(name)) assert.equal(m.add(t).ok, true);
    assert.equal(m.snapshot().avl.rootId, 20);
    assert.equal(m.snapshot().lastOperation.avl.rotations, ['LL', 'RR'].includes(name) ? 1 : 2);
    assertSystem(m);
  }
});
