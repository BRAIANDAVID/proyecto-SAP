// Construcción del reporte de evidencias (JSON / Markdown / CSV)
export const ESTADOS = ['Pendiente', 'OK', 'Falla', 'Bloqueado'];
export const AVISO = 'DATOS Y REGLAS FICTICIOS — Simulador local de práctica/portfolio de QA SAP. Sin relación con datos productivos ni de clientes.';

export function resumen(casos, resultados) {
  const est = (c) => resultados.casos[c.id]?.estado || 'Pendiente';
  const n = (f) => casos.filter(f).length;
  const total = casos.length;
  const ok = n((c) => est(c) === 'OK');
  return {
    'Total de casos': total, Positivos: n((c) => c.tipo === 'Positivo'), Negativos: n((c) => c.tipo === 'Negativo'), Frontera: n((c) => c.tipo === 'Frontera'),
    Pendientes: n((c) => est(c) === 'Pendiente'), OK: ok, Falla: n((c) => est(c) === 'Falla'), Bloqueado: n((c) => est(c) === 'Bloqueado'),
    '% casos OK': total ? Math.round((ok / total) * 1000) / 10 : 0,
  };
}

export function construirReporte(db, plan, ext) {
  const suites = [
    { nombre: 'Plan E2E (Excel)', casos: plan.casos, pasos: plan.pasos },
    { nombre: 'Suite del simulador (agregados)', casos: ext.casos, pasos: ext.pasos },
  ];
  const ev = db.evidencias || [];
  return {
    aviso: AVISO,
    generado: new Date().toISOString(),
    fuente: plan.fuente,
    configuracion: db.sistema.config,
    resumen: Object.fromEntries(suites.map((s) => [s.nombre, { ...resumen(s.casos, db.resultados), 'Total de pasos documentados': s.pasos.length }])),
    smoke: db.resultados.smoke || {},
    casos: suites.flatMap((s) => s.casos.map((c) => {
      const rc = db.resultados.casos[c.id] || {};
      return {
        suite: s.nombre, id: c.id, orden: c.orden, modulo: c.modulo, proceso: c.proceso, tipo: c.tipo, dependeDe: c.dependeDeTexto,
        resultadoEsperado: c.resultadoEsperado, criterioVerificacion: c.criterioVerificacion,
        estado: rc.estado || 'Pendiente', resultadoReal: rc.observacion || '', actualizado: rc.actualizado || null,
        autoprueba: db.resultados.autopruebas?.[c.id] || null,
        pasos: s.pasos.filter((p) => p.caso === c.id).map((p) => {
          const rp = db.resultados.pasos[`${c.id}#${p.paso}`] || {};
          return {
            paso: p.paso, transaccion: p.transaccion, accion: p.accion, valores: p.valores, resultadoEsperado: p.resultadoEsperado,
            estado: rp.estado || 'Pendiente', observacion: rp.observacion || '',
            evidencias: ev.filter((e) => e.caso === c.id && e.paso === p.paso).map((e) => ({ ts: e.ts, tcode: e.tcode, accion: e.accion, ok: e.ok, mensajes: e.mensajes, docs: e.docs })),
          };
        }),
      };
    })),
  };
}

const md = (t) => String(t ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
export function aMarkdown(rep) {
  const L = [];
  L.push('# Reporte de evidencias — Simulador SAP S/4HANA (MM + EWM)', '', `> ⚠️ ${rep.aviso}`, '', `- Generado: ${rep.generado}`, `- Fuente del plan: \`${rep.fuente}\``,
    `- Reglas configurables: E2E-009=${rep.configuracion.modoE2E009}, E2E-012=${rep.configuracion.modoE2E012}, E2E-018=${rep.configuracion.modoE2E018} (tolerancia ${rep.configuracion.toleranciaExcesoEM} %)`, '');
  for (const [suite, r] of Object.entries(rep.resumen)) {
    L.push(`## Resumen — ${suite}`, '', '| Indicador | Cantidad |', '|---|---|', ...Object.entries(r).map(([k, v]) => `| ${k} | ${v} |`), '');
  }
  if (Object.keys(rep.smoke).length) {
    L.push('## Smoke tests', '', '| ID | Resultado | Detalle | Fecha |', '|---|---|---|---|', ...Object.values(rep.smoke).map((s) => `| ${s.id} | ${s.ok ? 'OK' : 'Falla'} | ${md(s.detalle)} | ${s.ts} |`), '');
  }
  L.push('## Casos', '');
  for (const c of rep.casos) {
    L.push(`### ${c.id} — ${md(c.proceso)} (${c.tipo}) · **${c.estado}**`, '', `- Suite: ${c.suite} · Módulo: ${c.modulo} · Depende de: ${c.dependeDe}`,
      `- Resultado esperado: ${md(c.resultadoEsperado)}`, `- Criterio de verificación: ${md(c.criterioVerificacion)}`, `- Resultado real / observación: ${md(c.resultadoReal) || '—'}`);
    if (c.autoprueba) L.push(`- Autoprueba del simulador: ${c.autoprueba.coincide ? 'coincide' : 'NO coincide'} (${md(c.autoprueba.detalle)})`);
    L.push('', '| Paso | Transacción | Acción | Valores | Resultado esperado | Estado | Observación | Evidencias |', '|---|---|---|---|---|---|---|---|');
    for (const p of c.pasos) {
      const evs = p.evidencias.map((e) => `${e.tcode}: ${e.mensajes.map((m) => `[${m.tipo}] ${m.texto}`).join(' / ')}`).join('<br>');
      L.push(`| ${p.paso} | ${md(p.transaccion)} | ${md(p.accion)} | ${md(p.valores)} | ${md(p.resultadoEsperado)} | ${p.estado} | ${md(p.observacion)} | ${md(evs)} |`);
    }
    L.push('');
  }
  return L.join('\n');
}

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
export function aCSV(rep) {
  const cab = ['Suite', 'ID caso', 'Proceso', 'Tipo', 'Depende de', 'Estado caso', 'Resultado real / observación', 'Paso', 'Transacción / aplicación', 'Acción', 'Valores / campos', 'Resultado esperado del paso', 'Estado del paso', 'Observación del paso', 'Mensajes registrados', 'Documentos'];
  const filas = [cab];
  for (const c of rep.casos) for (const p of c.pasos) {
    filas.push([c.suite, c.id, c.proceso, c.tipo, c.dependeDe, c.estado, c.resultadoReal, p.paso, p.transaccion, p.accion, p.valores, p.resultadoEsperado, p.estado, p.observacion,
      p.evidencias.flatMap((e) => e.mensajes.map((m) => `${e.tcode} [${m.tipo}] ${m.texto}`)).join(' | '),
      p.evidencias.flatMap((e) => e.docs.map((d) => `${d.tipo} ${d.numero}`)).join(' | ')]);
  }
  return '﻿' + filas.map((f) => f.map(csv).join(';')).join('\r\n') + '\r\n';
}
