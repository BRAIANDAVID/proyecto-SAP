// Estructura de la base JSON del sandbox (data/sandbox-db.json / data/seed-initial.json)
import { crearSistemaInicial } from './engine.js';
import { AVISO } from './report.js';

export function resultadosIniciales(plan, ext) {
  const casos = {}, pasos = {};
  for (const c of [...plan.casos, ...ext.casos]) casos[c.id] = { estado: c.estado || 'Pendiente', observacion: c.resultadoReal || '', actualizado: null };
  for (const p of [...plan.pasos, ...ext.pasos]) pasos[`${p.caso}#${p.paso}`] = { estado: p.estado || 'Pendiente', observacion: '', actualizado: null };
  return { casos, pasos, autopruebas: {}, smoke: {} };
}

export function crearDbInicial(plan, ext) {
  return {
    version: 1,
    aviso: AVISO,
    sistema: crearSistemaInicial(),
    resultados: resultadosIniciales(plan, ext),
    evidencias: [],
    referencias: {},
    ui: { casoActivo: null, pasoActivo: null },
  };
}
