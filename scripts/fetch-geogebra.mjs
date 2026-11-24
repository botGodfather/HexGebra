// Downloads the GeoGebra Math Apps Bundle into vendor/geogebra/ (idempotent).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import extract from 'extract-zip';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendor = path.join(root, 'vendor');
const zipPath = path.join(vendor, 'geogebra.zip');
const outDir = path.join(vendor, 'geogebra');
// Pinned: the regression form relies on a GeoGebra-internal CSS class, so never pick up a newer bundle.
const URL_ = 'https://download.geogebra.org/installers/5.4/geogebra-math-apps-bundle-5-4-937-0.zip';

function findFile(dir, name) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name === name) return p;
    if (e.isDirectory()) { const r = findFile(p, name); if (r) return r; }
  }
  return null;
}

if (fs.existsSync(outDir) && findFile(outDir, 'deployggb.js')) {
  console.log('GeoGebra already present:', path.relative(root, findFile(outDir, 'deployggb.js')));
  process.exit(0);
}

fs.mkdirSync(vendor, { recursive: true });
if (!fs.existsSync(zipPath) || fs.statSync(zipPath).size < 1e6) {
  console.log('Downloading', URL_);
  const res = await fetch(URL_, { redirect: 'follow' });
  if (!res.ok) throw new Error('Download failed: HTTP ' + res.status);
  fs.writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));
}
fs.rmSync(outDir, { recursive: true, force: true });
await extract(zipPath, { dir: outDir });
const found = findFile(outDir, 'deployggb.js');
if (!found) throw new Error('deployggb.js not found in bundle');
console.log('Extracted. deployggb.js at', path.relative(root, found));
