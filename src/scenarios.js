export const SCENARIOS = [
  { id: 'productividad', label: 'Tareas de ejemplo', description: 'Prioridades mixtas, empates y vencimientos.' },
  { id: 'LL', label: 'Rotación LL', description: 'Insertar 30, 20 y 10 requiere un giro a la derecha.' },
  { id: 'RR', label: 'Rotación RR', description: 'Insertar 10, 20 y 30 requiere un giro a la izquierda.' },
  { id: 'LR', label: 'Rotación LR', description: 'Insertar 30, 10 y 20 requiere un giro izquierdo y luego derecho.' },
  { id: 'RL', label: 'Rotación RL', description: 'Insertar 10, 30 y 20 requiere un giro derecho y luego izquierdo.' },
];

function futureDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getScenario(name = 'productividad') {
  if (name === 'productividad') {
    return [
      { id: 101, descripcion: 'Preparar sustentación de ADA', prioridad: 3, vencimiento: futureDate(1), categoria: 'Universidad' },
      { id: 102, descripcion: 'Revisar rotaciones del AVL', prioridad: 3, vencimiento: futureDate(1), categoria: 'Universidad' },
      { id: 103, descripcion: 'Practicar búsquedas por ID', prioridad: 2, vencimiento: futureDate(2), categoria: 'Universidad' },
      { id: 104, descripcion: 'Organizar apuntes del semestre', prioridad: 1, vencimiento: futureDate(3), categoria: 'Personal' },
      { id: 105, descripcion: 'Verificar casos de prueba', prioridad: 3, vencimiento: futureDate(2), categoria: 'Universidad' },
    ];
  }
  const sequences = { LL: [30, 20, 10], RR: [10, 20, 30], LR: [30, 10, 20], RL: [10, 30, 20] };
  if (!sequences[name]) throw new RangeError('Ejemplo desconocido.');
  return sequences[name].map(id => ({ id, descripcion: `Tarea ${id} · caso ${name}`,
    prioridad: 2, vencimiento: futureDate(1), categoria: 'Demostración AVL' }));
}
