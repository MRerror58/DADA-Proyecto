import { MaxHeap } from './MaxHeap.js';
import { AVLTree } from './AVLTree.js';

const PUBLIC_FIELDS = ['descripcion', 'prioridad', 'vencimiento', 'categoria'];
const MAX_COUNTER = Number.MAX_SAFE_INTEGER + 1;

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

/** Fecha civil: evita que UTC cambie el día mostrado por el navegador. */
function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function normalizeFields(input) {
  if (typeof input.descripcion !== 'string' || !input.descripcion.trim()) {
    return failure('INVALID_INPUT', 'Escribe una descripción para la tarea.');
  }
  if (input.descripcion.trim().length > 240) {
    return failure('INVALID_INPUT', 'La descripción admite hasta 240 caracteres.');
  }
  if (![1, 2, 3].includes(input.prioridad)) {
    return failure('INVALID_INPUT', 'Selecciona una prioridad: baja, media o alta.');
  }
  if (!isValidDate(input.vencimiento)) {
    return failure('INVALID_INPUT', 'Escribe una fecha válida en formato AAAA-MM-DD.');
  }
  const category = input.categoria === undefined ? 'General' : input.categoria;
  if (typeof category !== 'string' || category.trim().length > 60) {
    return failure('INVALID_INPUT', 'La categoría debe ser un texto de hasta 60 caracteres.');
  }
  return {
    ok: true,
    value: {
      descripcion: input.descripcion.trim(),
      prioridad: input.prioridad,
      vencimiento: input.vencimiento,
      categoria: category.trim() || 'General',
    },
  };
}

function viewOf(task) {
  if (!task) return null;
  return Object.freeze({ id: task.id, descripcion: task.descripcion, prioridad: task.prioridad,
    vencimiento: task.vencimiento, categoria: task.categoria });
}

function emptyMetrics(label) {
  return { label, heap: { comparisons: 0, swaps: 0 },
    avl: { comparisons: 0, rotations: 0, visitedIds: [] } };
}

/** Único punto de mutación de la app: conserva las mismas tareas en heap y AVL. */
export class TaskManager {
  #heap = new MaxHeap();
  #avl = new AVLTree();
  #nextId = 101;
  #nextSequence = 0;
  #lastOperation = emptyMetrics('Sin operaciones todavía');

  get size() { return this.#heap.size; }

  #captureHeap() {
    const m = this.#heap.lastOperation;
    this.#lastOperation.heap.comparisons += m.comparisons;
    this.#lastOperation.heap.swaps += m.swaps;
  }

  #captureAVL() {
    const m = this.#avl.lastOperation;
    this.#lastOperation.avl.comparisons += m.comparisons;
    this.#lastOperation.avl.rotations += m.rotations;
    this.#lastOperation.avl.visitedIds.push(...m.visitedIds);
  }

  #makeTask(id, fields, sequence) {
    const task = { ...fields, heapIndex: -1 };
    // La clave del AVL no puede cambiar al editar ni al sustituir por un sucesor.
    Object.defineProperty(task, 'id', { value: id, enumerable: true });
    Object.defineProperty(task, 'secuencia', { value: sequence, enumerable: true });
    return task;
  }

  add(input) {
    if (!isRecord(input) || Object.keys(input).some(k => !['id', ...PUBLIC_FIELDS].includes(k))) {
      return failure('INVALID_INPUT', 'Los datos de la tarea no son válidos.');
    }
    const normalized = normalizeFields(input);
    if (!normalized.ok) return normalized;
    const id = input.id === undefined ? this.#nextId : input.id;
    if (!isId(id) || !Number.isSafeInteger(this.#nextSequence)) {
      return failure('INVALID_INPUT', 'El identificador o la secuencia exceden el rango permitido.');
    }
    this.#lastOperation = emptyMetrics(`Agregar tarea ${id}`);
    const existing = this.#avl.find(id);
    this.#captureAVL();
    if (existing) return failure('DUPLICATE_ID', `Ya existe una tarea con el ID ${id}.`);
    const task = this.#makeTask(id, normalized.value, this.#nextSequence);
    this.#avl.insert(task);
    this.#captureAVL();
    this.#heap.insert(task);
    this.#captureHeap();
    this.#nextId = Math.max(this.#nextId, id + 1);
    this.#nextSequence += 1;
    return { ok: true, value: viewOf(task) };
  }

  searchById(id) {
    if (!isId(id)) return failure('INVALID_INPUT', 'El ID debe ser un entero positivo.');
    this.#lastOperation = emptyMetrics(`Buscar tarea ${id}`);
    const task = this.#avl.find(id);
    this.#captureAVL();
    return task ? { ok: true, value: viewOf(task) }
      : failure('NOT_FOUND', `No hay una tarea pendiente con el ID ${id}.`);
  }

  peekNext() { return viewOf(this.#heap.peek()); }

  update(id, patch) {
    if (!isId(id) || !isRecord(patch) || !Object.keys(patch).length ||
        Object.keys(patch).some(k => !PUBLIC_FIELDS.includes(k))) {
      return failure('INVALID_INPUT', 'Solo puedes editar descripción, prioridad, vencimiento y categoría.');
    }
    this.#lastOperation = emptyMetrics(`Editar tarea ${id}`);
    const task = this.#avl.find(id);
    this.#captureAVL();
    if (!task) return failure('NOT_FOUND', `No hay una tarea pendiente con el ID ${id}.`);
    const normalized = normalizeFields({ ...viewOf(task), ...patch });
    if (!normalized.ok) return normalized;
    const changesOrder = normalized.value.prioridad !== task.prioridad ||
      normalized.value.vencimiento !== task.vencimiento;
    Object.assign(task, normalized.value);
    // Compartimos el objeto: el AVL ya observa los nuevos campos; su ID no cambió.
    if (changesOrder) {
      this.#heap.repairAt(task.heapIndex);
      this.#captureHeap();
    }
    return { ok: true, value: viewOf(task) };
  }

  completeNext() {
    this.#lastOperation = emptyMetrics('Completar la siguiente tarea');
    const task = this.#heap.extractMax();
    this.#captureHeap();
    if (!task) return failure('EMPTY_QUEUE', 'No hay tareas pendientes para completar.');
    this.#avl.remove(task.id);
    this.#captureAVL();
    this.#lastOperation.label = `Completar siguiente: tarea ${task.id}`;
    return { ok: true, value: viewOf(task) };
  }

  completeById(id) {
    if (!isId(id)) return failure('INVALID_INPUT', 'El ID debe ser un entero positivo.');
    this.#lastOperation = emptyMetrics(`Completar tarea ${id}`);
    const task = this.#avl.find(id);
    this.#captureAVL();
    if (!task) return failure('NOT_FOUND', `No hay una tarea pendiente con el ID ${id}.`);
    this.#heap.removeAt(task.heapIndex);
    this.#captureHeap();
    this.#avl.remove(id);
    this.#captureAVL();
    return { ok: true, value: viewOf(task) };
  }

  listById() { return this.#avl.inOrder().map(viewOf); }

  snapshot() {
    return {
      size: this.size,
      heap: this.#heap.snapshot(),
      avl: this.#avl.snapshot(),
      lastOperation: { label: this.#lastOperation.label, heap: { ...this.#lastOperation.heap },
        avl: { ...this.#lastOperation.avl, visitedIds: [...this.#lastOperation.avl.visitedIds] } },
    };
  }

  /** Persistimos tareas y desempates, no referencias ni nodos de árboles. O(n). */
  exportState() {
    return { schemaVersion: 1, nextId: this.#nextId, nextSequence: this.#nextSequence,
      tasks: this.#heap.snapshot().map(t => ({ ...viewOf(t), secuencia: t.secuencia })) };
  }

  /** Reconstrucción validada en una instancia nueva: fallo sin cambios parciales. */
  static fromState(state) {
    if (!isRecord(state) || state.schemaVersion !== 1 || !Array.isArray(state.tasks) ||
        state.tasks.length > 100000) {
      return failure('INVALID_INPUT', 'Los datos guardados no tienen un formato compatible.');
    }
    const manager = new TaskManager();
    const sequences = new Set();
    let maxId = 100;
    let maxSequence = -1;
    for (const record of state.tasks) {
      if (!isRecord(record) || !isId(record.id) || !Number.isSafeInteger(record.secuencia) ||
          record.secuencia < 0 || sequences.has(record.secuencia)) {
        return failure('INVALID_INPUT', 'Hay identificadores o secuencias inválidos en los datos guardados.');
      }
      const normalized = normalizeFields(record);
      if (!normalized.ok) return normalized;
      const task = manager.#makeTask(record.id, normalized.value, record.secuencia);
      if (!manager.#avl.insert(task)) {
        return failure('DUPLICATE_ID', `El archivo repite el ID ${record.id}.`);
      }
      manager.#heap.insert(task);
      sequences.add(record.secuencia);
      maxId = Math.max(maxId, record.id);
      maxSequence = Math.max(maxSequence, record.secuencia);
    }
    const validCounter = n => Number.isInteger(n) && n >= 0 && n <= MAX_COUNTER;
    if (!validCounter(state.nextId) || state.nextId <= maxId ||
        !validCounter(state.nextSequence) || state.nextSequence <= maxSequence) {
      return failure('INVALID_INPUT', 'Los contadores guardados no son consistentes.');
    }
    manager.#nextId = state.nextId;
    manager.#nextSequence = state.nextSequence;
    manager.#lastOperation = emptyMetrics('Tareas recuperadas de este navegador');
    return { ok: true, value: manager };
  }
}
