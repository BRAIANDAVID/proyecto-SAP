// Smoke tests rápidos del simulador (agregados para la suite del simulador).
import * as M from './engine.js';
import * as A from './autopilot.js';
import { SIMULADAS, CLAVE_SMOKE } from './tcodes.js';

export function ejecutarSmoke(plan, ext, sistemaSeed) {
  const casos = A.todosLosCasos(plan, ext);
  const libre = (s, c, a) => s.stock.filter((x) => x.material === 'MAT-TST-0001' && x.centro === c && x.almacen === a && !x.especial).reduce((t, x) => t + x.cantidad, 0);
  const pruebas = {
    'SMK-01': () => {
      const ok = plan.casos.length === 34 && plan.pasos.length === 94 && plan.transacciones.length === 74 &&
        plan.casos[0].id === 'E2E-001' && plan.casos[33].id === 'E2E-034';
      return [ok, `casos=${plan.casos.length}, pasos=${plan.pasos.length}, transacciones=${plan.transacciones.length}`];
    },
    'SMK-02': () => {
      const falt = CLAVE_SMOKE.filter((t) => !SIMULADAS[t]);
      return [!falt.length, falt.length ? `faltan: ${falt.join(', ')}` : `${CLAVE_SMOKE.length} transacciones clave simuladas`];
    },
    'SMK-03': () => {
      const p = A.prepararEstado(sistemaSeed, casos, 'E2E-017');
      return [p.ok && libre(p.sistema, 'CT01', 'A001') === 10, p.ok ? `stock CT01/A001 = ${libre(p.sistema, 'CT01', 'A001')}` : p.error];
    },
    'SMK-04': () => {
      const p = A.prepararEstado(sistemaSeed, casos, 'E2E-021');
      const ser = p.sistema.maestros.series['MAT-TST-0001|SN-TST-0001'];
      return [p.ok && libre(p.sistema, 'CT01', 'A001') === 0 && ser?.estado === 'AVLB', p.ok ? `stock=${libre(p.sistema, 'CT01', 'A001')}, SN-TST-0001=${ser?.estado}` : p.error];
    },
    'SMK-05': () => {
      const p = A.prepararEstado(sistemaSeed, casos, 'E2E-033');
      const q = p.sistema.ewmStock.filter((x) => x.ubicacion === 'BIN-TST-01').reduce((t, x) => t + x.cantidad, 0);
      return [p.ok && q === 1, p.ok ? `stock BIN-TST-01 = ${q}` : p.error];
    },
    'SMK-06': () => {
      const p = A.prepararEstado(sistemaSeed, casos, 'SIM-RES-03');
      if (!p.ok) return [false, p.error];
      const r = A.ejecutarGuion(p.sistema, 'SIM-RES-03', p.ctx);
      return [r.coincide === true, r.detalle];
    },
    'SMK-07': () => {
      const s = M.clone(sistemaSeed);
      const vacio = Object.values(s.docs).every((d) => !Object.keys(d).length) && !s.stock.length;
      const sucio = M.clone(s);
      A.ejecutarGuion(sucio, 'E2E-001', {});
      const restaurado = M.clone(sistemaSeed);
      return [vacio && JSON.stringify(restaurado) === JSON.stringify(sistemaSeed) && JSON.stringify(sucio) !== JSON.stringify(sistemaSeed), vacio ? 'seed sin documentos; restauración idéntica' : 'el seed contiene documentos'];
    },
  };
  return (ext.smoke || []).map((t) => {
    const t0 = Date.now();
    let ok = false, detalle = '';
    try { [ok, detalle] = pruebas[t.id] ? pruebas[t.id]() : [false, 'sin implementación']; } catch (e) { detalle = `Excepción: ${e.message}`; }
    return { id: t.id, titulo: t.titulo, ok, detalle, ms: Date.now() - t0, ts: new Date().toISOString() };
  });
}
