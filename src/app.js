import { TaskManager } from './TaskManager.js';
import { getScenario, SCENARIOS } from './scenarios.js';
import { renderHeap, renderAVL, renderHeapArray } from './treeView.js';

// La interfaz solo solicita operaciones al coordinador. No muta heap ni AVL.
const STORAGE_KEY = 'nodo-ada-state-v1';
const PRIORITIES = { 1: { label: 'Baja', className: 'badge-low' }, 2: { label: 'Media', className: 'badge-medium' }, 3: { label: 'Alta', className: 'badge-high' } };
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const $ = id => document.getElementById(id);
let manager = new TaskManager();
let editingId = null;
let activeView = 'tasks';
let searchedId = null;
let searchResult = null;
let searchRoute = [];

function localDateToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function readableDate(iso, includeYear = false) {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}${includeYear ? ` ${year}` : ''}`;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = String(content);
  return node;
}

function badge(priority) {
  const setting = PRIORITIES[priority];
  return element('span', `badge ${setting.className}`, setting.label);
}

function notify(message, kind = 'success') {
  const status = $('status-message');
  status.textContent = message;
  status.dataset.kind = kind;
  status.hidden = false;
}

function storageWarning(message) {
  $('storage-warning').textContent = message;
  $('storage-warning').hidden = false;
  $('storage-label').textContent = 'Cambios disponibles en esta pestaña; guardado local no disponible.';
}

function loadSavedState() {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) return;
    const restored = TaskManager.fromState(JSON.parse(serialized));
    if (!restored.ok) {
      storageWarning('Los datos guardados no tienen un formato válido. Se abrió una lista vacía; puedes volver a cargar un ejemplo.');
      return;
    }
    manager = restored.value;
  } catch (error) {
    storageWarning('No se pudieron recuperar las tareas guardadas. Puedes trabajar en esta pestaña normalmente.');
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(manager.exportState()));
    $('storage-warning').hidden = true;
    $('storage-label').textContent = 'Tus tareas se guardan en este navegador.';
  } catch (error) {
    storageWarning('El navegador no permitió guardar los cambios. Las tareas siguen disponibles mientras mantengas abierta esta pestaña.');
  }
}

function resetEditor() {
  editingId = null;
  $('task-form').reset();
  $('task-due').value = localDateToday();
  $('editor-heading').textContent = 'Nueva tarea';
  $('editor-note').textContent = 'Dale un lugar a lo que sigue.';
  $('submit-task').textContent = 'Agregar tarea';
  $('form-id-note').textContent = 'El ID se asigna automáticamente al guardar.';
  $('cancel-edit').hidden = true;
  $('form-error').hidden = true;
}

function clearSearchState() {
  searchedId = null;
  searchResult = null;
  searchRoute = [];
  $('search-id').value = '';
  $('structure-search-id').value = '';
}

function setView(view, focusTab = false) {
  activeView = view;
  for (const tab of document.querySelectorAll('[data-view]')) {
    const active = tab.dataset.view === view;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && focusTab) tab.focus();
  }
  $('tasks-panel').hidden = view !== 'tasks';
  $('structures-panel').hidden = view !== 'structures';
  // Cambiar de pestaña conserva la última ruta de búsqueda.
  if (view === 'structures') renderStructures(manager.snapshot());
}

function renderNextTask() {
  const next = manager.peekNext();
  $('complete-next').disabled = !next;
  $('next-meta').replaceChildren();
  if (!next) {
    $('next-heading').textContent = 'No hay tareas pendientes';
    $('next-meta').append(element('span', '', 'Agrega tu primera tarea para comenzar.'));
    return;
  }
  $('next-heading').textContent = next.descripcion;
  $('next-meta').append(badge(next.prioridad), element('span', '', `ID ${next.id}`), element('span', 'meta-divider', '·'), element('span', '', `Vence el ${readableDate(next.vencimiento, true)}`), element('span', 'meta-divider', '·'), element('span', '', next.categoria));
}

function taskAction(label, action, taskId, className = 'row-action') {
  const button = element('button', className, label);
  button.type = 'button';
  button.dataset.action = action;
  button.dataset.id = String(taskId);
  button.setAttribute('aria-label', `${label} tarea ${taskId}`);
  return button;
}

function renderTaskList(tasks) {
  $('task-count').textContent = String(tasks.length);
  const high = tasks.reduce((count, task) => count + Number(task.prioridad === 3), 0);
  $('priority-summary').textContent = tasks.length ? `${tasks.length === 1 ? '1 tarea' : `${tasks.length} tareas`} · ${high} de prioridad alta` : 'Todo listo para empezar.';
  $('empty-state').hidden = tasks.length !== 0;
  $('table-wrap').hidden = tasks.length === 0;
  $('clear-all').disabled = tasks.length === 0;
  const fragment = document.createDocumentFragment();
  for (const task of tasks) {
    const row = document.createElement('tr');
    if (searchResult && task.id === searchResult.id) row.classList.add('is-found');
    const id = element('td', 'task-id', task.id);
    id.dataset.label = 'ID';
    const description = element('td', 'task-description');
    description.dataset.label = 'Descripción';
    description.append(element('strong', '', task.descripcion), element('span', 'task-category', task.categoria));
    const priority = element('td');
    priority.dataset.label = 'Prioridad';
    priority.append(badge(task.prioridad));
    const due = element('td', 'task-due');
    due.dataset.label = 'Vence';
    const time = element('time', '', readableDate(task.vencimiento));
    time.dateTime = task.vencimiento;
    time.title = readableDate(task.vencimiento, true);
    due.append(time);
    const actions = element('td', 'task-actions-cell');
    actions.dataset.label = 'Acciones';
    const actionWrap = element('div', 'row-actions');
    actionWrap.append(taskAction('Editar', 'edit', task.id), taskAction('Completar', 'complete', task.id));
    actions.append(actionWrap);
    row.append(id, description, priority, due, actions);
    fragment.append(row);
  }
  $('task-rows').replaceChildren(fragment);
}

function renderSearchResult() {
  $('search-result').hidden = searchedId === null;
  $('structure-search-summary').hidden = searchedId === null;
  if (searchedId === null) return;
  const content = $('search-result-content');
  content.replaceChildren();
  const title = element('h3', '', searchResult ? `Tarea #${searchedId} encontrada` : `No se encontró el ID ${searchedId}`);
  title.id = 'search-result-heading';
  content.append(title);
  const route = searchRoute.length ? searchRoute.join(' → ') : 'árbol vacío';
  $('structure-search-summary').textContent = `${searchResult ? `ID ${searchedId} encontrado` : `ID ${searchedId} no encontrado`}. Recorrido del AVL: ${route}.`;
  if (searchResult) {
    content.append(element('p', 'search-task-description', searchResult.descripcion));
    const meta = element('div', 'result-meta');
    meta.append(badge(searchResult.prioridad), element('span', '', `Vence ${readableDate(searchResult.vencimiento, true)}`), element('span', '', searchResult.categoria));
    content.append(meta);
    const actions = element('div', 'result-actions');
    actions.append(taskAction('Editar', 'edit', searchedId, 'button button-secondary'), taskAction('Completar', 'complete', searchedId, 'button button-secondary'));
    const graphButton = element('button', 'button button-secondary', 'Ver recorrido');
    graphButton.type = 'button';
    graphButton.addEventListener('click', () => setView('structures', true));
    actions.append(graphButton);
    content.append(actions);
  } else {
    content.append(element('p', '', 'El identificador no está en la lista de pendientes. Comprueba el número o agrega una tarea.'));
  }
}

function countLabel(metadata) {
  if (!metadata.total) return 'Sin nodos pendientes.';
  return metadata.displayed < metadata.total
    ? `Se muestran ${metadata.displayed} de ${metadata.total} nodos. Todas las tareas siguen disponibles.`
    : `${metadata.total} ${metadata.total === 1 ? 'nodo' : 'nodos'} · Estado actual de la estructura.`;
}

function metric(id, value) {
  $(id).textContent = Number.isFinite(value) ? String(value) : '—';
}

function renderStructures(snapshot) {
  const heapMetadata = renderHeap($('heap-graph'), snapshot.heap);
  const avlMetadata = renderAVL($('avl-graph'), snapshot.avl, { visitedIds: searchRoute, foundId: searchResult?.id ?? null });
  renderHeapArray($('heap-array'), snapshot.heap);
  $('heap-caption').textContent = countLabel(heapMetadata);
  $('avl-caption').textContent = countLabel(avlMetadata);
  const ids = manager.listById().map(task => task.id);
  $('avl-inorder').textContent = ids.length ? `${ids.slice(0, 60).join(', ')}${ids.length > 60 ? ` … (${ids.length} en total)` : ''}` : 'Sin identificadores.';
  const heapIds = new Set(snapshot.heap.map(task => task.id));
  const consistent = snapshot.heap.length === snapshot.avl.nodes.length && heapIds.size === snapshot.heap.length && snapshot.avl.nodes.every(node => heapIds.has(node.id));
  $('sync-summary').dataset.valid = String(consistent);
  $('sync-summary').textContent = !consistent ? 'Revisar sincronización' : snapshot.size ? `Las mismas ${snapshot.size} ${snapshot.size === 1 ? 'tarea' : 'tareas'}` : 'Sin tareas pendientes';
  const operation = snapshot.lastOperation;
  $('operation-heading').textContent = operation?.label || 'Aún no hay operaciones';
  metric('heap-comparisons', operation?.heap?.comparisons);
  metric('heap-swaps', operation?.heap?.swaps);
  metric('avl-visits', Array.isArray(operation?.avl?.visitedIds) ? operation.avl.visitedIds.length : undefined);
  metric('avl-rotations', operation?.avl?.rotations);
}

function render() {
  renderNextTask();
  renderTaskList(manager.listById());
  renderSearchResult();
  if (activeView === 'structures') renderStructures(manager.snapshot());
}

function startEditing(id) {
  const result = manager.searchById(id);
  if (!result.ok) {
    notify(result.error.message, 'error');
    return;
  }
  const task = result.value;
  editingId = task.id;
  $('task-description').value = task.descripcion;
  $('task-due').value = task.vencimiento;
  $('task-category').value = task.categoria;
  document.querySelector(`input[name="prioridad"][value="${task.prioridad}"]`).checked = true;
  $('editor-heading').textContent = 'Editar tarea';
  $('editor-note').textContent = `Estás editando la tarea #${task.id}.`;
  $('submit-task').textContent = 'Guardar cambios';
  $('form-id-note').textContent = `ID ${task.id} · El identificador se conserva al editar.`;
  $('cancel-edit').hidden = false;
  $('form-error').hidden = true;
  setView('tasks');
  $('task-description').focus();
  $('task-form').scrollIntoView({ block: 'nearest', behavior: 'auto' });
}

function finishTask(id = null) {
  const result = id === null ? manager.completeNext() : manager.completeById(id);
  if (!result.ok) {
    notify(result.error.message, 'error');
    render();
    return;
  }
  clearSearchState();
  if (editingId === result.value.id) resetEditor();
  saveState();
  render();
  notify(`Tarea #${result.value.id} completada: ${result.value.descripcion}`);
}

function runSearch(id) {
  if (!Number.isSafeInteger(id) || id < 1) {
    notify('Escribe un ID entero positivo válido.', 'error');
    return;
  }
  const result = manager.searchById(id);
  searchedId = id;
  searchResult = result.ok ? result.value : null;
  searchRoute = [...(manager.snapshot().lastOperation?.avl?.visitedIds || [])];
  $('search-id').value = String(id);
  $('structure-search-id').value = String(id);
  render();
  notify(result.ok ? `Tarea #${id} encontrada.` : result.error.message, result.ok ? 'success' : 'info');
}

function confirmAction(title, message, acceptLabel) {
  const dialog = $('confirmation-dialog');
  $('confirmation-title').textContent = title;
  $('confirmation-message').textContent = message;
  $('confirmation-accept').textContent = acceptLabel;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.showModal();
  });
}

async function loadExample(name = $('scenario-select').value) {
  const scenario = SCENARIOS.find(item => item.id === name);
  if (!scenario) return;
  if (manager.size && !await confirmAction('¿Cargar este ejemplo?', 'El ejemplo reemplazará las tareas pendientes de este navegador. Puedes cancelar para conservar tu lista actual.', 'Reemplazar tareas')) return;
  const replacement = new TaskManager();
  for (const input of getScenario(name)) {
    const result = replacement.add(input);
    if (!result.ok) {
      notify(`No se pudo cargar el ejemplo: ${result.error.message}`, 'error');
      return;
    }
  }
  manager = replacement;
  clearSearchState();
  resetEditor();
  $('scenario-select').value = name;
  $('scenario-note').textContent = scenario.description;
  saveState();
  render();
  notify(`Ejemplo «${scenario.label}» cargado. ${manager.size} tareas pendientes.`, 'info');
}

for (const scenario of SCENARIOS) {
  const option = element('option', '', scenario.label);
  option.value = scenario.id;
  $('scenario-select').append(option);
}
$('scenario-select').value = 'productividad';

$('task-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = { descripcion: $('task-description').value, prioridad: Number(document.querySelector('input[name="prioridad"]:checked').value), vencimiento: $('task-due').value, categoria: $('task-category').value };
  const wasEditing = editingId !== null;
  const result = wasEditing ? manager.update(editingId, input) : manager.add(input);
  if (!result.ok) {
    $('form-error').textContent = result.error.message;
    $('form-error').hidden = false;
    return;
  }
  clearSearchState();
  resetEditor();
  saveState();
  render();
  notify(wasEditing ? `Cambios guardados en la tarea #${result.value.id}.` : `Tarea #${result.value.id} agregada.`);
  $('task-description').focus();
});

$('cancel-edit').addEventListener('click', () => { resetEditor(); $('task-description').focus(); });
$('complete-next').addEventListener('click', () => finishTask());
$('load-example').addEventListener('click', () => loadExample());
$('empty-load-example').addEventListener('click', () => loadExample('productividad'));
$('clear-search').addEventListener('click', () => { clearSearchState(); render(); $('search-id').focus(); });

for (const [form, input] of [['search-form', 'search-id'], ['structure-search-form', 'structure-search-id']]) {
  $(form).addEventListener('submit', event => { event.preventDefault(); runSearch(Number($(input).value)); });
}

$('tasks-panel').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === 'edit') startEditing(id);
  if (button.dataset.action === 'complete') finishTask(id);
});

for (const tab of document.querySelectorAll('[data-view]')) {
  tab.addEventListener('click', () => setView(tab.dataset.view));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const view = event.key === 'Home' ? 'tasks' : event.key === 'End' ? 'structures' : activeView === 'tasks' ? 'structures' : 'tasks';
    setView(view, true);
  });
}

document.querySelector('.brand').addEventListener('click', event => { event.preventDefault(); setView('tasks', true); });
$('clear-all').addEventListener('click', async () => {
  if (!manager.size || !await confirmAction('¿Vaciar todas las tareas?', 'Se retirarán todas las tareas pendientes de este navegador. Esta acción no se puede deshacer.', 'Vaciar tareas')) return;
  manager = new TaskManager();
  clearSearchState();
  resetEditor();
  $('scenario-note').textContent = 'Carga un ejemplo o crea tareas para observar las estructuras.';
  saveState();
  render();
  notify('La lista de pendientes quedó vacía.', 'info');
});

loadSavedState();
resetEditor();
render();
