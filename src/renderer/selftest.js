// Generic selftest registry. Other modules add cases with registerCases().
const groups = [];

export function registerCases(name, cases) {
  groups.push({ name, cases });
}

export async function runAll() {
  let passed = 0;
  let failed = 0;
  const results = [];
  for (const group of groups) {
    for (const c of group.cases) {
      const id = `${group.name}/${c.name}`;
      console.log('CASE ' + id);
      try {
        await c.run();
        passed++;
        results.push({ name: id, ok: true });
      } catch (err) {
        failed++;
        results.push({ name: id, ok: false, error: String((err && err.message) || err) });
      }
    }
  }
  return { passed, failed, results };
}
