// Exporta el reporte de evidencias desde la línea de comandos: npm run report [json|md|csv|all]
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { RUTAS, RAIZ, leerJSON, asegurarDb } from './paths.js';
import { construirReporte, aMarkdown, aCSV } from '../src/engine/report.js';

const fmt = (process.argv[2] || 'all').toLowerCase();
const rep = construirReporte(asegurarDb(), leerJSON(RUTAS.plan), leerJSON(RUTAS.ext));
const sello = rep.generado.replace(/[-:]/g, '').slice(0, 15);
mkdirSync(RUTAS.evidencias, { recursive: true });
const salidas = { json: () => JSON.stringify(rep, null, 2), md: () => aMarkdown(rep), csv: () => aCSV(rep) };
for (const f of fmt === 'all' ? Object.keys(salidas) : [fmt]) {
  if (!salidas[f]) { console.error(`Formato desconocido: ${f}`); process.exit(1); }
  const archivo = path.join(RUTAS.evidencias, `reporte-evidencias-${sello}.${f}`);
  writeFileSync(archivo, salidas[f]());
  console.log('Generado:', path.relative(RAIZ, archivo));
}
