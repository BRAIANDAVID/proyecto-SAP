import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.join(RAIZ, 'data');
export const RUTAS = {
  plan: path.join(DATA, 'plan-e2e.json'),
  ext: path.join(DATA, 'sim-extensions.json'),
  seed: path.join(DATA, 'seed-initial.json'),
  db: path.join(DATA, 'sandbox-db.json'),
  snapshots: path.join(DATA, 'snapshots'),
  evidencias: path.join(RAIZ, 'evidencias'),
  src: path.join(RAIZ, 'src'),
};
export const leerJSON = (f) => JSON.parse(readFileSync(f, 'utf8'));
export function escribirJSON(f, obj) {
  mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n');
  renameSync(tmp, f);
}
export function asegurarDb() {
  if (!existsSync(RUTAS.db)) escribirJSON(RUTAS.db, leerJSON(RUTAS.seed));
  return leerJSON(RUTAS.db);
}
