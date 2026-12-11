import test from 'node:test';
import assert from 'node:assert/strict';
import { MaxHeap, higherPriority } from '../src/MaxHeap.js';

function task(id, prioridad = 2, vencimiento = '2026-12-11', secuencia = id) {
  return { id, descripcion: `Tarea ${id}`, prioridad, vencimiento, categoria: 'ADA', secuencia, heapIndex: -1 };
}

function assertHeap(heap) {
  assert.equal(heap.size, heap.items.length);
  for (let index = 0; index < heap.items.length; index += 1) {
    assert.equal(heap.items[index].heapIndex, index, `Índice incorrecto para ${heap.items[index].id}`);
    if (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      assert.equal(higherPriority(heap.items[index], heap.items[parent]), false, `Hijo ${index} supera al padre ${parent}`);
    }
  }
}

test('compara prioridad, fecha y llegada en ese orden', () => {
  assert.equal(higherPriority(task(1, 3, '2027-01-01'), task(2, 2, '2026-01-01')), true);
  assert.equal(higherPriority(task(1, 2, '2026-12-10'), task(2, 2, '2026-12-11')), true);
  assert.equal(higherPriority(task(99, 2, '2026-12-11', 1), task(1, 2, '2026-12-11', 2)), true);
  const same = task(1);
  assert.equal(higherPriority(same, same), false);
});

test('vacío y un elemento: retornos, identidad e índice al retirar', () => {
  const heap = new MaxHeap();
  assert.equal(heap.size, 0);
  assert.equal(heap.peek(), null);
  assert.equal(heap.extractMax(), null);
  assert.deepEqual(heap.lastOperation, { type: 'extractMax', comparisons: 0, swaps: 0 });
  const only = task(101);
  assert.equal(heap.insert(only), undefined);
  assert.equal(heap.peek(), only);
  assert.equal(only.heapIndex, 0);
  assert.equal(heap.extractMax(), only);
  assert.equal(only.heapIndex, -1);
  assert.equal(heap.size, 0);
  assertHeap(heap);
});

test('extrae con prioridades y empates sin depender del ID', () => {
  const heap = new MaxHeap();
  const tasks = [
    task(10, 1, '2026-12-01', 0),
    task(20, 3, '2026-12-12', 1),
    task(90, 3, '2026-12-11', 2),
    task(30, 2, '2026-12-01', 3),
    task(5, 3, '2026-12-11', 4),
    task(40, 2, '2026-12-02', 5),
  ];
  for (const item of tasks) {
    heap.insert(item);
    assertHeap(heap);
  }
  const extracted = [];
  while (heap.size) {
    const removed = heap.extractMax();
    extracted.push(removed.id);
    assert.equal(removed.heapIndex, -1);
    assertHeap(heap);
  }
  assert.deepEqual(extracted, [90, 5, 20, 30, 40, 10]);
});

test('removeAt repara hacia arriba, hacia abajo y permite retirar el último', () => {
  // Fechas crecientes producen un heap conocido. El último nodo precede al
  // padre del nodo que se elimina: al reemplazarlo debe subir una posición.
  const heap = new MaxHeap();
  for (const day of [1, 5, 2, 7, 8, 3, 4]) {
    heap.insert(task(day, 2, `2026-12-${String(day).padStart(2, '0')}`));
  }
  assert.deepEqual(heap.items.map(item => item.id), [1, 5, 2, 7, 8, 3, 4]);
  const seventh = heap.items[3];
  assert.equal(heap.removeAt(3), seventh);
  assert.equal(seventh.heapIndex, -1);
  assert.deepEqual(heap.items.map(item => item.id), [1, 4, 2, 5, 8, 3]);
  assertHeap(heap);

  const root = heap.peek();
  assert.equal(heap.removeAt(0), root);
  assert.equal(root.heapIndex, -1);
  assert.equal(heap.peek().id, 2);
  assertHeap(heap);

  const last = heap.items[heap.size - 1];
  assert.equal(heap.removeAt(last.heapIndex), last);
  assert.equal(last.heapIndex, -1);
  assert.deepEqual(heap.lastOperation, { type: 'removeAt', comparisons: 0, swaps: 0 });
  assertHeap(heap);
});

test('repairAt refleja cambios compartidos de prioridad y fecha en ambas direcciones', () => {
  const heap = new MaxHeap();
  const first = task(1, 2, '2026-12-11', 0);
  const second = task(2, 2, '2026-12-12', 1);
  const third = task(3, 1, '2026-12-13', 2);
  for (const item of [first, second, third]) heap.insert(item);

  third.prioridad = 3;
  assert.equal(heap.repairAt(third.heapIndex), undefined);
  assert.equal(heap.peek(), third);
  assertHeap(heap);

  third.prioridad = 1;
  heap.repairAt(third.heapIndex);
  assert.equal(heap.peek(), first);
  assertHeap(heap);

  second.vencimiento = '2026-12-10';
  heap.repairAt(second.heapIndex);
  assert.equal(heap.peek(), second);
  assertHeap(heap);

  second.vencimiento = '2026-12-20';
  heap.repairAt(second.heapIndex);
  assert.equal(heap.peek(), first);
  assertHeap(heap);
});

test('rechaza índices inválidos sin modificar las tareas ni las métricas', () => {
  const heap = new MaxHeap();
  heap.insert(task(1));
  const before = heap.snapshot();
  const metrics = { ...heap.lastOperation };
  for (const index of [-1, 1, 0.5, NaN, Infinity, '0', undefined]) {
    assert.throws(() => heap.removeAt(index), RangeError);
    assert.throws(() => heap.repairAt(index), RangeError);
  }
  assert.deepEqual(heap.snapshot(), before);
  assert.deepEqual(heap.lastOperation, metrics);
});

test('snapshot copia las tareas y las lecturas conservan métricas; mutaciones las reinician', () => {
  const heap = new MaxHeap();
  const low = task(1, 1);
  const high = task(2, 3);
  heap.insert(low);
  heap.insert(high);
  assert.deepEqual(heap.lastOperation, { type: 'insert', comparisons: 1, swaps: 1 });
  const metrics = { ...heap.lastOperation };
  const snapshot = heap.snapshot();
  assert.notEqual(snapshot, heap.items);
  assert.notEqual(snapshot[0], high);
  assert.equal(snapshot[0].heapIndex, 0);
  snapshot[0].descripcion = 'Solo cambia la copia';
  snapshot[0].heapIndex = 50;
  snapshot.pop();
  assert.equal(heap.peek(), high);
  assert.equal(high.descripcion, 'Tarea 2');
  assert.equal(high.heapIndex, 0);
  assert.equal(heap.size, 2);
  assert.deepEqual(heap.lastOperation, metrics);

  heap.removeAt(1);
  assert.deepEqual(heap.lastOperation, { type: 'removeAt', comparisons: 0, swaps: 0 });
  heap.repairAt(0);
  assert.deepEqual(heap.lastOperation, { type: 'repairAt', comparisons: 0, swaps: 0 });
});

test('secuencia determinista de altas, ediciones y retiros conserva heap e índices', () => {
  const heap = new MaxHeap();
  const active = [];
  let seed = 0xada2026;
  const random = maximum => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % maximum;
  };

  for (let id = 1; id <= 100; id += 1) {
    const item = task(id, random(3) + 1, `2026-12-${String(random(28) + 1).padStart(2, '0')}`, id);
    active.push(item);
    heap.insert(item);
    assertHeap(heap);
  }

  for (let step = 0; step < 150; step += 1) {
    const chosen = active[random(active.length)];
    if (step % 3 === 0 && active.length > 1) {
      assert.equal(heap.removeAt(chosen.heapIndex), chosen);
      active.splice(active.indexOf(chosen), 1);
      assert.equal(chosen.heapIndex, -1);
    } else {
      chosen.prioridad = random(3) + 1;
      chosen.vencimiento = `2026-12-${String(random(28) + 1).padStart(2, '0')}`;
      heap.repairAt(chosen.heapIndex);
    }
    assertHeap(heap);
    const expected = active.reduce((best, current) => higherPriority(current, best) ? current : best);
    assert.equal(heap.peek(), expected);
    assert.equal(heap.size, active.length);
  }

  let previous = heap.extractMax();
  while (heap.size) {
    const current = heap.extractMax();
    assert.equal(higherPriority(current, previous), false);
    assertHeap(heap);
    previous = current;
  }
});
