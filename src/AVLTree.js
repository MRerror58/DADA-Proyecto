/**
 * Árbol AVL que indexa las tareas por su ID numérico.
 *
 * Cada nodo conserva la referencia recibida: el heap y el AVL pueden compartir
 * el mismo objeto Task sin duplicar sus datos. TaskManager valida las entradas
 * y mantiene el ID inmutable durante toda la vida de la tarea.
 */
export class AVLTree {
  constructor() {
    this.root = null;
    this._size = 0;
    this._beginOperation('init');
  }

  get size() {
    return this._size;
  }

  /** Inserta una referencia. Un ID duplicado no reemplaza la tarea existente. */
  insert(task) {
    this._beginOperation('insert');
    let inserted = false;

    const insertNode = (node) => {
      if (node === null) {
        inserted = true;
        return { task, left: null, right: null, height: 1 };
      }

      this._visit(node);
      if (task.id === node.task.id) return node;

      if (task.id < node.task.id) {
        node.left = insertNode(node.left);
      } else {
        node.right = insertNode(node.right);
      }

      // Al regresar de la recursión actualizamos alturas y corregimos balance.
      return this._rebalance(node);
    };

    this.root = insertNode(this.root);
    if (inserted) this._size += 1;
    return inserted;
  }

  /** Retorna el objeto original o null; no modifica la forma del árbol. */
  find(id) {
    this._beginOperation('find');
    let node = this.root;

    while (node !== null) {
      this._visit(node);
      if (id === node.task.id) return node.task;
      node = id < node.task.id ? node.left : node.right;
    }

    return null;
  }

  /**
   * Elimina por ID y retorna la referencia de la tarea solicitada.
   * Si hay dos hijos, mueve la referencia del sucesor, nunca cambia task.id.
   */
  remove(id) {
    this._beginOperation('remove');
    let removedTask = null;

    const removeNode = (node) => {
      if (node === null) return null;

      this._visit(node);
      if (id === node.task.id) {
        // Guardamos el objeto antes de reemplazar la referencia por el sucesor.
        removedTask = node.task;
        if (node.left === null) return node.right;
        if (node.right === null) return node.left;

        const successor = this._detachMin(node.right);
        node.task = successor.task;
        node.right = successor.root;
      } else if (id < node.task.id) {
        node.left = removeNode(node.left);
      } else {
        node.right = removeNode(node.right);
      }

      // Una eliminación puede exigir correcciones en varios ancestros.
      return this._rebalance(node);
    };

    this.root = removeNode(this.root);
    if (removedTask !== null) this._size -= 1;
    return removedTask;
  }

  /** Referencias a las tareas en orden de ID. No reinicia las métricas. */
  inOrder() {
    const tasks = [];
    const visit = (node) => {
      if (node === null) return;
      visit(node.left);
      tasks.push(node.task);
      visit(node.right);
    };

    visit(this.root);
    return tasks;
  }

  /** Copia plana para dibujar el árbol sin exponer referencias mutables. */
  snapshot() {
    const nodes = [];
    const visit = (node) => {
      if (node === null) return;
      nodes.push({
        id: node.task.id,
        height: node.height,
        balance: this._balance(node),
        leftId: node.left?.task.id ?? null,
        rightId: node.right?.task.id ?? null,
      });
      visit(node.left);
      visit(node.right);
    };

    visit(this.root);
    return { rootId: this.root?.task.id ?? null, nodes };
  }

  _beginOperation(type) {
    this.lastOperation = { type, comparisons: 0, rotations: 0, visitedIds: [] };
  }

  _visit(node, compareId = true) {
    this.lastOperation.visitedIds.push(node.task.id);
    // Una comparación significa contrastar la clave buscada con este nodo,
    // independientemente de cuántos operadores relacionales use JavaScript.
    if (compareId) this.lastOperation.comparisons += 1;
  }

  _height(node) {
    return node === null ? 0 : node.height;
  }

  _updateHeight(node) {
    node.height = 1 + Math.max(this._height(node.left), this._height(node.right));
  }

  _balance(node) {
    return this._height(node.left) - this._height(node.right);
  }

  _rotateRight(node) {
    const pivot = node.left;
    const middle = pivot.right;
    pivot.right = node;
    node.left = middle;
    // Primero se actualiza el nodo que bajó y después la nueva raíz local.
    this._updateHeight(node);
    this._updateHeight(pivot);
    this.lastOperation.rotations += 1;
    return pivot;
  }

  _rotateLeft(node) {
    const pivot = node.right;
    const middle = pivot.left;
    pivot.left = node;
    node.right = middle;
    this._updateHeight(node);
    this._updateHeight(pivot);
    this.lastOperation.rotations += 1;
    return pivot;
  }

  _rebalance(node) {
    this._updateHeight(node);
    const balance = this._balance(node);

    if (balance > 1) {
      // LL requiere un giro; LR requiere primero girar el hijo izquierdo.
      if (this._balance(node.left) < 0) {
        node.left = this._rotateLeft(node.left);
      }
      return this._rotateRight(node);
    }

    if (balance < -1) {
      // RR requiere un giro; RL requiere primero girar el hijo derecho.
      if (this._balance(node.right) > 0) {
        node.right = this._rotateRight(node.right);
      }
      return this._rotateLeft(node);
    }

    return node;
  }

  /** Extrae el mínimo de un subárbol y reequilibra su camino de regreso. */
  _detachMin(node) {
    // Seguir el hijo izquierdo visita nodos, pero no compara IDs entre sí.
    this._visit(node, false);
    if (node.left === null) {
      return { root: node.right, task: node.task };
    }

    const minimum = this._detachMin(node.left);
    node.left = minimum.root;
    return { root: this._rebalance(node), task: minimum.task };
  }
}
