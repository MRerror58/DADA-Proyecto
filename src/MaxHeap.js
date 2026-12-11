/**
 * Decide qué tarea debe salir primero. Las fechas ya están normalizadas como
 * YYYY-MM-DD por TaskManager; por eso su orden alfabético coincide con el día.
 * No depende de posiciones del arreglo ni modifica las tareas recibidas.
 */
export function higherPriority(a, b) {
  if (a.prioridad !== b.prioridad) return a.prioridad > b.prioridad;
  if (a.vencimiento !== b.vencimiento) return a.vencimiento < b.vencimiento;
  return a.secuencia < b.secuencia;
}

/**
 * Montículo binario máximo: cada padre precede a sus hijos según el comparador.
 * El arreglo NO está completamente ordenado: solo su raíz es la siguiente.
 * Guarda las mismas referencias Task que el AVL y conserva su heapIndex.
 */
export class MaxHeap {
  constructor() {
    this.items = [];
    this.lastOperation = { type: 'none', comparisons: 0, swaps: 0 };
  }

  get size() {
    return this.items.length;
  }

  /** Consulta O(1). No extrae ni cambia las métricas de la última mutación. */
  peek() {
    return this.items[0] ?? null;
  }

  /** Inserta al final y sube mientras preceda al padre: O(log n). */
  insert(task) {
    this._beginOperation('insert');
    task.heapIndex = this.items.length;
    this.items.push(task);
    this._siftUp(task.heapIndex);
  }

  /** Retira la raíz y restaura el montículo: O(log n). */
  extractMax() {
    this._beginOperation('extractMax');
    if (this.items.length === 0) return null;
    return this._removeAt(0);
  }

  /**
   * El coordinador obtiene el índice mediante la tarea encontrada en el AVL.
   * Así se retira cualquier tarea sin recorrer el arreglo para buscar su ID.
   */
  removeAt(index) {
    this._assertIndex(index);
    this._beginOperation('removeAt');
    return this._removeAt(index);
  }

  /**
   * Se usa después de editar prioridad o vencimiento en una tarea compartida.
   * Solo esa tarea puede romper el orden; basta subirla o bajarla: O(log n).
   */
  repairAt(index) {
    this._assertIndex(index);
    this._beginOperation('repairAt');
    this._repairAt(index);
  }

  /** Copia O(n) para dibujar: editar la instantánea no modifica las tareas. */
  snapshot() {
    return this.items.map(task => ({ ...task }));
  }

  _beginOperation(type) {
    this.lastOperation = { type, comparisons: 0, swaps: 0 };
  }

  _assertIndex(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.items.length) {
      throw new RangeError('El índice no pertenece al montículo.');
    }
  }

  _higher(a, b) {
    this.lastOperation.comparisons += 1;
    return higherPriority(a, b);
  }

  _swap(a, b) {
    if (a === b) return;
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    this.items[a].heapIndex = a;
    this.items[b].heapIndex = b;
    this.lastOperation.swaps += 1;
  }

  _siftUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this._higher(this.items[index], this.items[parent])) break;
      this._swap(index, parent);
      index = parent;
    }
    return index;
  }

  _siftDown(index) {
    while (true) {
      const left = 2 * index + 1;
      const right = left + 1;
      let best = index;

      if (left < this.items.length && this._higher(this.items[left], this.items[best])) {
        best = left;
      }
      if (right < this.items.length && this._higher(this.items[right], this.items[best])) {
        best = right;
      }
      if (best === index) return index;

      this._swap(index, best);
      index = best;
    }
  }

  _repairAt(index) {
    // Si pudo subir, ya ocupa una posición válida. Si no, podría necesitar bajar.
    const finalIndex = this._siftUp(index);
    if (finalIndex === index) this._siftDown(index);
  }

  _removeAt(index) {
    const last = this.items.length - 1;
    this._swap(index, last);
    const removed = this.items.pop();
    removed.heapIndex = -1;

    // Al quitar el último elemento no queda ninguna posición por reparar.
    if (index < this.items.length) this._repairAt(index);
    return removed;
  }
}
