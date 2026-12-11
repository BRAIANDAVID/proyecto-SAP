// npm test / npm run smoke — smoke tests + autoprueba de todos los casos (modo estándar y estricto)
import { RUTAS, leerJSON } from './paths.js';
import { ejecutarSmoke } from '../src/engine/smoke.js';
import * as A from '../src/engine/autopilot.js';
import { clone } from '../src/engine/engine.js';
import { tcodesDeTexto } from '../src/engine/tcodes.js';
import { construirReporte, aMarkdown, aCSV } from '../src/engine/report.js';

const soloSmoke = process.argv.includes('--smoke');
const plan = leerJSON(RUTAS.plan), ext = leerJSON(RUTAS.ext), seed = leerJSON(RUTAS.seed);
let fallas = 0;
const linea = (ok, id, txt) => { if (!ok) fallas++; console.log(`${ok ? '  ✔' : '  ✘'} ${id.padEnd(11)} ${txt}`); };

console.log('Smoke tests');
for (const r of ejecutarSmoke(plan, ext, seed.sistema)) linea(r.ok, r.id, `${r.titulo} — ${r.detalle} (${r.ms} ms)`);

if (!soloSmoke) {
  const casos = A.todosLosCasos(plan, ext);
  for (const modo of ['estandar', 'estricto']) {
    console.log(`\nAutoprueba de casos — reglas configurables en modo ${modo}`);
    const base = clone(seed.sistema);
    Object.assign(base.config, { modoE2E009: modo, modoE2E012: modo, modoE2E018: modo });
    for (const c of casos) {
      const r = A.autoprueba(base, casos, c.id);
      const msg = (r.mensajes || []).find((m) => m.tipo === 'E' || m.tipo === 'W');
      linea(r.coincide === true, c.id, `${r.esperado || ''}${msg ? ` → [${msg.tipo}] ${msg.texto.slice(0, 90)}` : ''}${r.coincide ? '' : ` · ${r.detalle}`}`);
    }
  }
  console.log('\nPasos del Excel enlazados a transacciones simuladas');
  let prev = [];
  const sinTcode = [];
  for (const p of [...plan.pasos, ...ext.pasos]) {
    const t = tcodesDeTexto(p.transaccion);
    if (t.length) prev = t; else if (!/^(Grabar|Verificar|Cancelar|Completar|Verificar y|Grabar y)/i.test(p.transaccion)) sinTcode.push(`${p.caso}#${p.paso}`);
  }
  linea(!sinTcode.length, 'PASOS', sinTcode.length ? `sin transacción: ${sinTcode.join(', ')}` : `${plan.pasos.length + ext.pasos.length} pasos resueltos`);
  const rep = construirReporte(seed, plan, ext);
  linea(rep.casos.length === 41 && aMarkdown(rep).length > 1000 && aCSV(rep).split('\r\n').length === 94 + ext.pasos.length + 2, 'REPORTE', 'JSON/Markdown/CSV generados desde el seed');
}
console.log(fallas ? `\n${fallas} verificación(es) fallida(s)` : '\nTodo OK');
process.exit(fallas ? 1 : 0);
