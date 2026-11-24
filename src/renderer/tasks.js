// Task registry. Task modules call registerTask({id, title, mount(container)}).
// Registering an id that already exists (e.g. a stub) replaces it in place.
export const TASK_SLOTS = [
  { id: 'funksjon', title: 'Funksjon og graf' },
  { id: 'skjaering', title: 'Skjæringspunkt' },
  { id: 'ekstrem', title: 'Topp-/bunnpunkt' },
  { id: 'regresjon', title: 'Regresjon (tabell)' },
  { id: 'vekst', title: 'Vekstfaktor / prosent' },
];

const registry = new Map();

export function registerTask(task) {
  if (!task || !task.id || !task.title || typeof task.mount !== 'function') {
    throw new Error('registerTask: need {id, title, mount}');
  }
  registry.set(task.id, task);
}

export function getTasks() {
  const known = TASK_SLOTS.map((s) => registry.get(s.id)).filter(Boolean);
  const extra = [...registry.values()].filter((t) => !TASK_SLOTS.some((s) => s.id === t.id));
  return known.concat(extra);
}

// Placeholder tasks; later tasks replace them by registering the same id.
for (const slot of TASK_SLOTS) {
  registerTask({
    id: slot.id,
    title: slot.title,
    mount(container) {
      const p = document.createElement('p');
      p.className = 'placeholder';
      p.textContent = 'Kommer snart';
      container.append(p);
    },
  });
}
