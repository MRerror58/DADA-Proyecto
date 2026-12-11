import test from 'node:test';
import assert from 'node:assert/strict';
import { AVLTree } from '../src/AVLTree.js';

const makeTask = (id) => ({
  id,
  descripcion: `Tarea ${id}`,
  prioridad: 2,
  vencimiento: '2026-12-11',
  categoria: 'Prueba',
  secuencia: id,
  heapIndex: -1,
});

function build(ids) {
  const tree = new AVLTree();
  const tasks = new Map();
  for (const id of ids) {
    const task = makeTask(id);
    tasks.set(id, task);
    assert.equal(tree.insert(task), true);
  }
  return { tree, tasks };
}

/** Recalcula alturas desde las hojas para no confiar en las del algoritmo. */
function assertAVL(tree, expectedIds) {
  let count = 0;
  const seen = new Set();
  const walk = (node, lower = -Infinity, upper = Infinity) => {
    if (node === null) return 0;
    assert.ok(!seen.has(node), 'No hay ciclos ni nodos compartidos');
    seen.add(node);
    assert.ok(node.task.id > lower && node.task.id < upper, 'Orden BST estricto');
    const leftHeight = walk(node.left, lower, node.task.id);
    const rightHeight = walk(node.right, node.task.id, upper);
    assert.ok(Math.abs(leftHeight - rightHeight) <= 1, `Balance del ID ${node.task.id}`);
    const realHeight = 1 + Math.max(leftHeight, rightHeight);
    assert.equal(node.height, realHeight, `Altura del ID ${node.task.id}`);
    count += 1;
    return realHeight;
  };
  walk(tree.root);
  assert.equal(tree.size, count);
  assert.deepEqual(tree.inOrder().map((task) => task.id), [...expectedIds].sort((a, b) => a - b));
}

test('AVL vacío: búsqueda, eliminación, recorrido e instantánea', () => {
  const tree = new AVLTree();
  assert.equal(tree.root, null);
  assert.equal(tree.size, 0);
  assert.equal(tree.find(1), null);
  assert.equal(tree.remove(1), null);
  assert.deepEqual(tree.inOrder(), []);
  assert.deepEqual(tree.snapshot(), { rootId: null, nodes: [] });
  assert.deepEqual(tree.lastOperation, {
    type: 'remove', comparisons: 0, rotations: 0, visitedIds: [],
  });
});

for (const [name, ids, rotations] of [
  ['LL', [30, 20, 10], 1],
  ['RR', [10, 20, 30], 1],
  ['LR', [30, 10, 20], 2],
  ['RL', [10, 30, 20], 2],
]) {
  test(`Rotación ${name}: raíz, alturas, balance y cantidad de giros`, () => {
    const { tree } = build(ids);
    assert.equal(tree.root.task.id, 20);
    assert.equal(tree.root.left.task.id, 10);
    assert.equal(tree.root.right.task.id, 30);
    assert.equal(tree.lastOperation.rotations, rotations);
    assert.equal(tree.lastOperation.type, 'insert');
    assert.equal(tree.lastOperation.comparisons, 2);
    assertAVL(tree, ids);
  });
}

test('inOrder y find preservan las referencias originales', () => {
  const ids = [50, 30, 70, 20, 40, 60, 80];
  const { tree, tasks } = build(ids);
  const ordered = tree.inOrder();
  for (const task of ordered) {
    assert.strictEqual(task, tasks.get(task.id));
    assert.strictEqual(tree.find(task.id), task);
  }
  assertAVL(tree, ids);
});

test('Un duplicado no sustituye el objeto ni modifica el tamaño o la forma', () => {
  const { tree, tasks } = build([20, 10, 30]);
  const before = tree.snapshot();
  const duplicate = { ...makeTask(10), descripcion: 'No debe reemplazar' };
  assert.equal(tree.insert(duplicate), false);
  assert.equal(tree.size, 3);
  assert.deepEqual(tree.snapshot(), before);
  assert.equal(tree.lastOperation.type, 'insert');
  assert.equal(tree.lastOperation.rotations, 0);
  assert.strictEqual(tree.find(10), tasks.get(10));
});

test('Las búsquedas registran solo su recorrido y las lecturas no borran métricas', () => {
  const { tree } = build([20, 10, 30, 5, 15, 25, 35]);
  assert.equal(tree.find(15).id, 15);
  assert.deepEqual(tree.lastOperation, {
    type: 'find', comparisons: 3, rotations: 0, visitedIds: [20, 10, 15],
  });
  const metrics = tree.lastOperation;
  tree.snapshot();
  tree.inOrder();
  assert.strictEqual(tree.lastOperation, metrics);
  assert.equal(tree.find(99), null);
  assert.deepEqual(tree.lastOperation.visitedIds, [20, 30, 35]);
  assert.equal(tree.lastOperation.comparisons, 3);
});

test('Eliminar un ID ausente no modifica el árbol', () => {
  const { tree } = build([20, 10, 30]);
  const before = tree.snapshot();
  assert.equal(tree.remove(999), null);
  assert.deepEqual(tree.snapshot(), before);
  assert.equal(tree.size, 3);
  assert.deepEqual(tree.lastOperation, {
    type: 'remove', comparisons: 2, rotations: 0, visitedIds: [20, 30],
  });
});

test('Eliminar una hoja conserva orden y alturas', () => {
  const { tree, tasks } = build([20, 10, 30]);
  assert.strictEqual(tree.remove(10), tasks.get(10));
  assertAVL(tree, [20, 30]);
});

test('Eliminar un nodo con un hijo enlaza el hijo con su nuevo padre', () => {
  const { tree, tasks } = build([20, 10, 30, 25]);
  assert.strictEqual(tree.remove(30), tasks.get(30));
  assert.strictEqual(tree.root.right.task, tasks.get(25));
  assertAVL(tree, [20, 10, 25]);
});

test('Eliminar la única raíz devuelve la tarea original y vacía el árbol', () => {
  const { tree, tasks } = build([10]);
  assert.strictEqual(tree.remove(10), tasks.get(10));
  assert.equal(tree.root, null);
  assertAVL(tree, []);
  assert.equal(tree.remove(10), null);
});

test('Dos hijos: devuelve el eliminado y conserva la referencia del sucesor', () => {
  const ids = [40, 20, 70, 10, 30, 50, 80, 55];
  const tree = new AVLTree();
  const tasks = new Map();
  for (const id of ids) {
    // Congelar los objetos detecta cualquier intento de reescribir su ID.
    const task = Object.freeze(makeTask(id));
    tasks.set(id, task);
    tree.insert(task);
  }
  const removed = tree.remove(40);
  assert.strictEqual(removed, tasks.get(40));
  assert.equal(removed.id, 40);
  assert.equal(tree.root.task.id, 50);
  assert.strictEqual(tree.root.task, tasks.get(50));
  assert.equal(tree.lastOperation.type, 'remove');
  assert.deepEqual(tree.lastOperation.visitedIds, [40, 70, 50]);
  assert.equal(tree.lastOperation.comparisons, 1);
  assertAVL(tree, ids.filter((id) => id !== 40));
  for (const id of ids.filter((value) => value !== 40)) {
    assert.strictEqual(tree.find(id), tasks.get(id));
    assert.equal(tasks.get(id).id, id);
  }
  assert.equal(tree.find(40), null);
});

test('Eliminar con sucesor inmediato preserva su hijo derecho', () => {
  const { tree, tasks } = build([20, 10, 30, 35]);
  assert.strictEqual(tree.remove(20), tasks.get(20));
  assert.strictEqual(tree.root.task, tasks.get(30));
  assert.strictEqual(tree.root.right.task, tasks.get(35));
  assertAVL(tree, [10, 30, 35]);
});

test('Eliminación con hijo de balance cero aplica la rotación correcta', () => {
  const { tree } = build([4, 2, 5, 1, 3]);
  tree.remove(5);
  assert.equal(tree.root.task.id, 2);
  assert.equal(tree.lastOperation.rotations, 1);
  assertAVL(tree, [4, 2, 1, 3]);
});

test('Eliminación que exige rotación doble LR', () => {
  const { tree } = build([5, 2, 8, 3]);
  tree.remove(8);
  assert.equal(tree.root.task.id, 3);
  assert.equal(tree.lastOperation.rotations, 2);
  assertAVL(tree, [5, 2, 3]);
});

test('Eliminación que exige rotación doble RL', () => {
  const { tree } = build([2, 1, 5, 3]);
  tree.remove(1);
  assert.equal(tree.root.task.id, 3);
  assert.equal(tree.lastOperation.rotations, 2);
  assertAVL(tree, [2, 5, 3]);
});

test('Una eliminación reequilibra dos ancestros distintos en cadena', () => {
  const ids = [50, 30, 80, 20, 40, 70, 90, 10, 25, 35, 45, 60, 5];
  const { tree, tasks } = build(ids);
  assert.equal(tree.root.task.id, 50);
  assert.equal(tree.root.height, 5);
  assert.strictEqual(tree.remove(90), tasks.get(90));
  // Primero gira el subárbol de 80; su menor altura obliga a girar el de 50.
  assert.equal(tree.lastOperation.rotations, 2);
  assert.equal(tree.root.task.id, 30);
  assert.equal(tree.root.height, 4);
  assert.equal(tree.root.right.task.id, 50);
  assert.equal(tree.root.right.right.task.id, 70);
  assertAVL(tree, ids.filter((id) => id !== 90));
});

test('El snapshot es una copia plana y no permite alterar el estado', () => {
  const { tree } = build([20, 10, 30]);
  const snapshot = tree.snapshot();
  assert.deepEqual(snapshot, {
    rootId: 20,
    nodes: [
      { id: 20, height: 2, balance: 0, leftId: 10, rightId: 30 },
      { id: 10, height: 1, balance: 0, leftId: null, rightId: null },
      { id: 30, height: 1, balance: 0, leftId: null, rightId: null },
    ],
  });
  snapshot.rootId = 999;
  snapshot.nodes[0].id = 999;
  snapshot.nodes[0].height = 99;
  snapshot.nodes.splice(1);
  assertAVL(tree, [20, 10, 30]);
  assert.equal(tree.snapshot().rootId, 20);
});

test('Inserciones ordenadas y eliminaciones encadenadas mantienen todos los invariantes', () => {
  const tree = new AVLTree();
  const remaining = new Set();
  const tasks = new Map();
  for (let id = 1; id <= 127; id += 1) {
    const task = makeTask(id);
    tasks.set(id, task);
    remaining.add(id);
    assert.equal(tree.insert(task), true);
    assertAVL(tree, remaining);
  }
  // Secuencia determinista: primero pares ascendentes y después impares.
  const order = [
    ...Array.from({ length: 63 }, (_, index) => (index + 1) * 2),
    ...Array.from({ length: 64 }, (_, index) => index * 2 + 1),
  ];
  let rotations = 0;
  for (const id of order) {
    assert.strictEqual(tree.remove(id), tasks.get(id));
    rotations += tree.lastOperation.rotations;
    remaining.delete(id);
    assertAVL(tree, remaining);
  }
  assert.ok(rotations > 0, 'La secuencia realmente provocó reequilibrios');
  assert.equal(tree.root, null);
  assert.equal(tree.size, 0);
});

test('Un lote creciente mantiene las búsquedas dentro de la altura del AVL', () => {
  for (const size of [15, 63, 255]) {
    const { tree } = build(Array.from({ length: size }, (_, index) => index + 1));
    const height = tree.root.height;
    for (const id of [1, Math.ceil(size / 2), size, size + 1]) {
      const result = tree.find(id);
      assert.equal(result?.id ?? null, id <= size ? id : null);
      assert.ok(tree.lastOperation.comparisons <= height);
    }
    assert.ok(height <= Math.ceil(1.45 * Math.log2(size + 2)));
    assertAVL(tree, Array.from({ length: size }, (_, index) => index + 1));
  }
});
