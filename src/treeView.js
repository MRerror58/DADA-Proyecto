// Las coordenadas solo organizan el dibujo: los enlaces proceden del estado real.
const SVG_NS = 'http://www.w3.org/2000/svg';
const VISUAL_LIMIT = 31;
const PRIORITY_LABEL = { 1: 'Baja', 2: 'Media', 3: 'Alta' };

function svgElement(name, attributes = {}, text = null) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== null) element.textContent = String(text);
  return element;
}

function createSvg(container, width, height, label, description) {
  const svg = svgElement('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', class: 'tree-svg', 'aria-label': label });
  svg.style.width = '100%';
  svg.style.minWidth = `${width}px`;
  svg.append(svgElement('title', {}, label), svgElement('desc', {}, description));
  container.replaceChildren(svg);
  container.tabIndex = 0;
  container.setAttribute('aria-label', `${label}. Área desplazable.`);
  return svg;
}

function emptyGraph(container, message) {
  const paragraph = document.createElement('p');
  paragraph.className = 'tree-empty';
  paragraph.textContent = message;
  container.replaceChildren(paragraph);
  container.removeAttribute('tabindex');
  container.removeAttribute('aria-label');
}

function drawNode(svg, { id, x, y, detail, width, root = false, visited = false, found = false }) {
  const classes = ['tree-node', root && 'is-root', visited && 'is-visited', found && 'is-found'].filter(Boolean).join(' ');
  const group = svgElement('g', { class: classes });
  group.append(svgElement('title', {}, `ID ${id}. ${detail}`));
  const shape = width <= 58
    ? svgElement('circle', { cx: x, cy: y, r: 27, class: 'node-shape' })
    : svgElement('rect', { x: x - width / 2, y: y - 25, width, height: 50, rx: 13, class: 'node-shape' });
  group.append(shape, svgElement('text', { x, y: y + 1, class: 'node-id' }, id), svgElement('text', { x, y: y + 46, class: 'node-detail' }, detail));
  svg.append(group);
}

function drawEdge(svg, parent, child, visited = false) {
  svg.append(svgElement('line', { x1: parent.x, y1: parent.y, x2: child.x, y2: child.y, class: `graph-edge${visited ? ' is-visited' : ''}` }));
}

export function renderHeap(container, tasks) {
  const visible = tasks.slice(0, VISUAL_LIMIT);
  if (!visible.length) {
    emptyGraph(container, 'El próximo pendiente ocupará la raíz del montículo.');
    return { displayed: 0, total: 0 };
  }
  const nodeWidth = Math.max(54, ...visible.map(task => String(task.id).length * 9 + 16));
  const levels = Math.floor(Math.log2(visible.length)) + 1;
  const width = Math.max(500, 2 ** (levels - 1) * (nodeWidth + 28));
  const height = levels * 112 + 15;
  const points = visible.map((task, index) => {
    const level = Math.floor(Math.log2(index + 1));
    const levelPosition = index - (2 ** level - 1);
    return { task, x: (levelPosition + 0.5) * width / 2 ** level, y: 45 + level * 112 };
  });
  const svg = createSvg(container, width, height, `Montículo máximo, ${tasks.length} tareas`, 'La raíz es la tarea siguiente. Los hijos se obtienen de las posiciones 2i + 1 y 2i + 2 del arreglo.');
  for (let index = 1; index < points.length; index++) drawEdge(svg, points[Math.floor((index - 1) / 2)], points[index]);
  points.forEach((point, index) => drawNode(svg, { ...point, id: point.task.id, detail: `${PRIORITY_LABEL[point.task.prioridad]} · i = ${index}`, width: nodeWidth, root: index === 0 }));
  return { displayed: visible.length, total: tasks.length };
}

export function renderAVL(container, snapshot, options = {}) {
  if (snapshot.rootId === null || !snapshot.nodes.length) {
    emptyGraph(container, 'Los identificadores aparecerán aquí al crear tareas.');
    return { displayed: 0, total: 0 };
  }
  const byId = new Map(snapshot.nodes.map(node => [node.id, node]));
  const selected = new Set();
  const queue = [snapshot.rootId];
  // Primeros nodos por niveles: siempre conservamos los antecesores visibles.
  for (let index = 0; index < queue.length && selected.size < VISUAL_LIMIT; index++) {
    const id = queue[index];
    const node = byId.get(id);
    if (!node || selected.has(id)) continue;
    selected.add(id);
    if (node.leftId !== null) queue.push(node.leftId);
    if (node.rightId !== null) queue.push(node.rightId);
  }
  const order = [];
  const depths = new Map();
  const explored = new Set();
  function placeInOrder(id, depth) {
    if (id === null || !selected.has(id) || explored.has(id)) return;
    explored.add(id);
    const node = byId.get(id);
    depths.set(id, depth);
    placeInOrder(node.leftId, depth + 1);
    order.push(id);
    placeInOrder(node.rightId, depth + 1);
  }
  placeInOrder(snapshot.rootId, 0);
  const nodeWidth = Math.max(54, ...order.map(id => String(id).length * 9 + 16));
  const width = Math.max(500, order.length * (nodeWidth + 20));
  const height = (Math.max(...depths.values()) + 1) * 112 + 15;
  const points = new Map(order.map((id, index) => [id, { x: (index + 0.5) * width / order.length, y: 45 + depths.get(id) * 112 }]));
  const visited = new Set(options.visitedIds || []);
  const svg = createSvg(container, width, height, `Árbol AVL, ${snapshot.nodes.length} tareas`, 'Cada nodo muestra su ID, altura y factor de equilibrio. La ruta de la última búsqueda tiene borde turquesa y su resultado, borde ámbar.');
  for (const id of order) {
    const node = byId.get(id);
    for (const childId of [node.leftId, node.rightId]) {
      if (points.has(childId)) drawEdge(svg, points.get(id), points.get(childId), visited.has(id) && visited.has(childId));
    }
  }
  for (const id of order) {
    const node = byId.get(id);
    drawNode(svg, { id, ...points.get(id), detail: `h ${node.height} · FE ${node.balance}`, width: nodeWidth, root: id === snapshot.rootId, visited: visited.has(id), found: id === options.foundId });
  }
  return { displayed: order.length, total: snapshot.nodes.length };
}

export function renderHeapArray(container, tasks) {
  container.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Arreglo vacío.';
    container.append(empty);
    return;
  }
  for (const [index, task] of tasks.slice(0, VISUAL_LIMIT).entries()) {
    const cell = document.createElement('span');
    cell.className = 'array-cell';
    const position = document.createElement('span');
    position.className = 'array-index';
    position.textContent = `i ${index}`;
    const value = document.createElement('span');
    value.className = 'array-value';
    value.textContent = String(task.id);
    cell.title = `Posición ${index}, tarea ${task.id}, prioridad ${PRIORITY_LABEL[task.prioridad]}`;
    cell.append(position, value);
    container.append(cell);
  }
}
