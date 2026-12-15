// Visor de casos: lista lateral + panel del caso activo (pasos, estados, evidencias, preparar/restaurar)
import * as A from '../engine/autopilot.js';
import { clone } from '../engine/engine.js';
import { tcodesDeTexto } from '../engine/tcodes.js';
import { ESTADOS, construirReporte, aMarkdown, aCSV } from '../engine/report.js';
import { app, $, $$, esc, guardar, abrir, api, estado, modal, confirmar, listaMensajes, reemplazarSistema, registrar, vista } from './core.js';

const filtro = { suite: 'excel', estado: '', texto: '' };
const CTX_TXT = { solped: 'SolPed (E2E-008)', contrato: 'Contrato (E2E-011)', pedido: 'Pedido general (E2E-013)', docEM: 'Doc. material 101 (E2E-016)', docAnulacion: 'Doc. anulación (E2E-020)', entregaEntrante: 'Entrega entrante (E2E-030)', entregaSalida: 'Entrega de salida (E2E-033)', reserva: 'Reserva (SIM-RES-01)' };
const CTX_ULT = { solped: 'SolPed', contrato: 'Contrato', pedido: 'Pedido', docEM: 'Documento de material', entregaEntrante: 'Entrega entrante', entregaSalida: 'Entrega de salida', reserva: 'Reserva' };
export const estadoCaso = (id) => app.db.resultados.casos[id]?.estado || 'Pendiente';
const clsEst = (e) => ({ Pendiente: 'pen', OK: 'ok', Falla: 'fal', Bloqueado: 'blo' }[e] || 'pen');
const esExcel = (c) => !c.suite;

// ---------------------------------------------------------------- Lista lateral
export function renderLista() {
  const el = $('#casos');
  const lista = app.casos.filter((c) => (filtro.suite === 'excel' ? esExcel(c) : !esExcel(c)) && (!filtro.estado || estadoCaso(c.id) === filtro.estado) &&
    (!filtro.texto || `${c.id} ${c.proceso}`.toLowerCase().includes(filtro.texto.toLowerCase())));
  const cuenta = (suite) => app.casos.filter((c) => (suite === 'excel' ? esExcel(c) : !esExcel(c))).length;
  el.innerHTML = `<div class="side-h">
      <div class="seg"><button data-s="excel" class="${filtro.suite === 'excel' ? 'on' : ''}">Plan E2E · Excel (${cuenta('excel')})</button><button data-s="sim" class="${filtro.suite === 'sim' ? 'on' : ''}">Suite simulador (${cuenta('sim')})</button></div>
      <div class="side-f"><input id="f_txt" placeholder="Buscar caso…" value="${esc(filtro.texto)}"><select id="f_est"><option value="">Todos</option>${ESTADOS.map((e) => `<option${e === filtro.estado ? ' selected' : ''}>${e}</option>`).join('')}</select></div>
    </div><div class="side-l">${lista.map((c) => `<button class="caso-i${app.db.ui.casoActivo === c.id ? ' on' : ''}" data-id="${c.id}"><span class="dot d-${clsEst(estadoCaso(c.id))}" title="${estadoCaso(c.id)}"></span><span class="ci-id">${c.id}</span><span class="ci-t">${esc(c.proceso)}</span><span class="tipo t-${c.tipo}">${c.tipo[0]}</span></button>`).join('') || '<div class="vacio">Sin casos.</div>'}
    ${filtro.suite === 'sim' ? '<button class="caso-i smk" id="ir_smoke"><span class="ci-id">SMK</span><span class="ci-t">Smoke tests rápidos (automáticos)</span></button>' : ''}</div>`;
  $$('.seg button', el).forEach((b) => b.addEventListener('click', () => { filtro.suite = b.dataset.s; renderLista(); }));
  $('#f_txt').addEventListener('input', (e) => { filtro.texto = e.target.value; renderLista(); $('#f_txt').focus(); $('#f_txt').setSelectionRange(99, 99); });
  $('#f_est').addEventListener('change', (e) => { filtro.estado = e.target.value; renderLista(); });
  $$('.caso-i[data-id]', el).forEach((b) => b.addEventListener('click', () => seleccionarCaso(b.dataset.id)));
  $('#ir_smoke')?.addEventListener('click', () => vista('SMOKE'));
}

export function seleccionarCaso(id) {
  const c = app.casos.find((x) => x.id === id);
  if (!c) return;
  filtro.suite = esExcel(c) ? 'excel' : 'sim';
  const ps = app.pasos.filter((p) => p.caso === id);
  app.db.ui.casoActivo = id;
  app.db.ui.pasoActivo = (ps.find((p) => (app.db.resultados.pasos[`${id}#${p.paso}`]?.estado || 'Pendiente') !== 'OK') || ps[0])?.paso || null;
  document.body.classList.add('con-panel');
  guardar();
  renderLista();
  renderPanel();
}

// ---------------------------------------------------------------- Panel del caso
export function renderPanel() {
  const el = $('#panel');
  const id = app.db.ui.casoActivo;
  const c = app.casos.find((x) => x.id === id);
  actualizarFab();
  if (!c) { el.innerHTML = panelVacio(); bindPanelVacio(el); return; }
  const rc = app.db.resultados.casos[id];
  const pasos = app.pasos.filter((p) => p.caso === id);
  const nota = app.ext.notasCasos?.[id];
  const deps = c.dependeDe || [];
  const depsNoOk = deps.filter((d) => estadoCaso(d) !== 'OK');
  const regla = app.ext.reglasConfigurables.find((r) => r.caso === id);
  const evCaso = app.db.evidencias.filter((e) => e.caso === id);
  const docs = [...new Map(evCaso.filter((e) => e.ok).flatMap((e) => e.docs).map((d) => [`${d.tipo}|${d.numero}`, d])).values()];
  const auto = app.db.resultados.autopruebas?.[id];
  const idx = app.casos.indexOf(c);
  const ctx = app.db.referencias?.ctx || {};
  let prevTx = [];
  el.innerHTML = `
    <div class="pn-h">
      <div class="pn-nav"><button class="btn sm" id="pn_prev"${idx ? '' : ' disabled'}>◀</button><button class="btn sm" id="pn_next"${idx < app.casos.length - 1 ? '' : ' disabled'}>▶</button><button class="btn sm" id="pn_close" title="Cerrar Suite QA">✕</button></div>
      <div class="pn-id">${c.id} <span class="tipo t-${c.tipo}">${c.tipo}</span> <span class="mod">${c.modulo}</span> <span class="orden">Orden ${c.orden}</span></div>
      <div class="pn-t">${esc(c.proceso)}</div>
      <div class="pn-src">${esExcel(c) ? 'Fuente: Excel · hoja Casos_E2E / Pasos_detallados (texto literal)' : `<b>Agregado para la suite del simulador</b> · ${esc(c.origen || '')}`}</div>
    </div>
    <div class="pn-sec">
      <div class="lbl">Depende de</div>
      <div>${deps.length ? deps.map((d) => `<button class="chip c-${clsEst(estadoCaso(d))}" data-ir="${d}">${d} · ${estadoCaso(d)}</button>`).join(' ') : esc(c.dependeDeTexto || '-')}</div>
      ${depsNoOk.length ? `<div class="aviso">⚠ Dependencias sin OK: ${depsNoOk.join(', ')}. Puede ejecutarlas o usar <b>Preparar estado</b>.</div>` : ''}
      <div class="lbl">Precondición</div><div>${esc(c.precondicion)}</div>
      <div class="lbl">Resultado esperado</div><div>${esc(c.resultadoEsperado)}</div>
      <div class="lbl">Criterio de verificación</div><div>${esc(c.criterioVerificacion)}</div>
      ${regla ? `<div class="nota nota-sim"><b>Regla simulada del sandbox (configurable):</b> ${esc(regla.texto)} → modo actual <b>${app.db.sistema.config[regla.clave] === 'estricto' ? 'ESTRICTO: ' + esc(regla.estricto) : 'ESTÁNDAR: ' + esc(regla.estandar)}</b>. <a href="#" id="pn_cfg">Cambiar</a></div>` : ''}
      ${nota ? `<div class="nota nota-info"><b>Nota del simulador</b> (no forma parte del Excel): ${esc(nota)}</div>` : ''}
    </div>
    <div class="pn-sec acciones">
      <button class="btn" id="pn_prep" title="Restaura el seed y ejecuta automáticamente las dependencias">Preparar estado${deps.length ? ` (${A.cierreDependencias(app.casos, id).length} dep.)` : ''}</button>
      <button class="btn" id="pn_snap">Snapshot antes del caso</button>
      <button class="btn" id="pn_rest">Restaurar…</button>
      <button class="btn" id="pn_auto" title="Ejecuta el caso con los valores del Excel sobre una copia aislada">Autoprueba</button>
    </div>
    ${auto ? `<div class="pn-sec auto ${auto.coincide ? 'ok' : 'fal'}"><b>Autoprueba del simulador:</b> ${auto.coincide ? '✔ coincide con el resultado esperado' : '✖ no coincide'} · <small>${esc(auto.esperado || '')} · ${esc(auto.ts?.slice(0, 19).replace('T', ' ') || '')}</small> <a href="#" id="pn_autov">ver mensajes</a><br><small>No reemplaza la ejecución manual ni marca el caso.</small></div>` : ''}
    ${Object.keys(ctx).length && app.db.referencias.preparadoPara ? `<div class="pn-sec refs"><div class="lbl">Referencias del estado preparado para ${esc(app.db.referencias.preparadoPara)}</div>${Object.entries(ctx).map(([k, v]) => `<span class="ref">${esc(CTX_TXT[k] || k)}: <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
    <div class="pn-sec"><div class="lbl">Pasos detallados (${pasos.length})</div>
    ${pasos.map((p) => {
      const k = `${id}#${p.paso}`;
      const rp = app.db.resultados.pasos[k] || {};
      const evs = app.db.evidencias.filter((e) => e.caso === id && e.paso === p.paso);
      let tx = tcodesDeTexto(p.transaccion);
      if (!tx.length) tx = prevTx; else prevTx = tx;
      const activo = app.db.ui.pasoActivo === p.paso;
      return `<div class="paso${activo ? ' activo' : ''}">
        <div class="paso-h"><b>Paso ${p.paso}</b>
          <select class="est-sel e-${clsEst(rp.estado || 'Pendiente')}" data-paso="${p.paso}">${ESTADOS.map((e) => `<option${e === (rp.estado || 'Pendiente') ? ' selected' : ''}>${e}</option>`).join('')}</select>
          ${activo ? '<span class="activo-tag">● Registrando evidencias</span>' : `<button class="btn sm" data-act="${p.paso}">Activar</button>`}
        </div>
        <div class="paso-tx"><span class="lbl2">Transacción / aplicación:</span> ${esc(p.transaccion)} ${tx.map((t) => `<button class="tx-btn" data-tx="${t}" data-paso="${p.paso}">/n${t}</button>`).join('')}</div>
        <div><span class="lbl2">Acción:</span> ${esc(p.accion)}</div>
        <div><span class="lbl2">Valores / campos:</span> ${esc(p.valores)}</div>
        <div><span class="lbl2">Resultado esperado del paso:</span> ${esc(p.resultadoEsperado)}</div>
        <textarea class="obs" data-paso="${p.paso}" rows="2" placeholder="Observación del paso (resultado real)…">${esc(rp.observacion || '')}</textarea>
        ${evs.length ? `<details class="evs"><summary>Evidencias registradas (${evs.length})</summary>${evs.map((e) => `<div class="ev ev-${e.ok ? 'ok' : 'ko'}"><small>${e.ts.slice(11, 19)} · ${esc(e.tcode)} · ${esc(e.accion)}</small>${e.mensajes.map((m) => `<div class="m-${m.tipo}">[${m.tipo}] ${esc(m.texto)}</div>`).join('')}${e.docs.length && e.ok ? `<div class="docs">${e.docs.map((d) => `${esc(d.tipo)} <b>${esc(d.numero)}</b>`).join(' · ')}</div>` : ''}</div>`).join('')}</details>` : ''}
      </div>`;
    }).join('')}</div>
    ${docs.length ? `<div class="pn-sec"><div class="lbl">Documentos generados en este caso</div>${docs.map((d) => `<span class="ref">${esc(d.tipo)}: <b>${esc(d.numero)}</b></span>`).join('')}</div>` : ''}
    <div class="pn-sec pn-res">
      <div class="lbl">Estado del caso</div>
      <div class="seg est">${ESTADOS.map((e) => `<button class="${(rc?.estado || 'Pendiente') === e ? 'on e-' + clsEst(e) : ''}" data-est="${e}">${e}</button>`).join('')}</div>
      <div class="lbl">Resultado real / observación</div>
      <textarea id="pn_obs" rows="3" placeholder="Qué ocurrió realmente (mensajes, números de documento, diferencias)…">${esc(rc?.observacion || '')}</textarea>
      ${rc?.actualizado ? `<small>Actualizado: ${rc.actualizado.slice(0, 19).replace('T', ' ')}</small>` : ''}
    </div>`;

  $('#pn_prev').addEventListener('click', () => seleccionarCaso(app.casos[idx - 1].id));
  $('#pn_next').addEventListener('click', () => seleccionarCaso(app.casos[idx + 1].id));
  $('#pn_close').addEventListener('click', () => cerrarSuite());
  $('#pn_cfg')?.addEventListener('click', (e) => { e.preventDefault(); vista('CONFIG'); });
  $$('[data-ir]', el).forEach((b) => b.addEventListener('click', () => seleccionarCaso(b.dataset.ir)));
  $$('[data-act]', el).forEach((b) => b.addEventListener('click', () => { app.db.ui.pasoActivo = Number(b.dataset.act); guardar(); renderPanel(); }));
  $$('.tx-btn', el).forEach((b) => b.addEventListener('click', () => {
    app.db.ui.pasoActivo = Number(b.dataset.paso); guardar();
    // Al abrir la transacción del paso, el drawer se cierra (salvo que esté acoplado) y queda el botón flotante del caso.
    if (!document.body.classList.contains('drawer-dock')) document.body.classList.remove('con-panel');
    renderPanel(); abrir(b.dataset.tx);
  }));
  $$('.est-sel', el).forEach((s) => s.addEventListener('change', () => { const r = app.db.resultados.pasos[`${id}#${s.dataset.paso}`]; r.estado = s.value; r.actualizado = new Date().toISOString(); guardar(); renderPanel(); }));
  $$('.obs', el).forEach((t) => t.addEventListener('change', () => { const r = app.db.resultados.pasos[`${id}#${t.dataset.paso}`]; r.observacion = t.value; r.actualizado = new Date().toISOString(); guardar(); }));
  $('#pn_obs').addEventListener('change', (e) => { rc.observacion = e.target.value; rc.actualizado = new Date().toISOString(); guardar(); });
  $$('[data-est]', el).forEach((b) => b.addEventListener('click', () => marcarCaso(id, b.dataset.est)));
  $('#pn_prep').addEventListener('click', () => prepararEstado(id));
  $('#pn_snap').addEventListener('click', () => crearSnapshot(`Antes de ${id}`, 'caso', id));
  $('#pn_rest').addEventListener('click', () => dialogoRestaurar(id));
  $('#pn_auto').addEventListener('click', () => { autoprueba(id); renderPanel(); });
  $('#pn_autov')?.addEventListener('click', (e) => { e.preventDefault(); modal(`Autoprueba ${id}`, `<p>${esc(auto.detalle)}</p>${auto.dependencias?.length ? `<p>Dependencias ejecutadas: ${auto.dependencias.join(', ')}</p>` : ''}${listaMensajes(auto.mensajes || [])}`); });
}

// ---------------------------------------------------------------- Drawer "Suite QA": abrir / cerrar / acoplar, botón flotante
export function abrirSuite() { document.body.classList.add('con-panel'); actualizarFab(); }
export function cerrarSuite() { document.body.classList.remove('con-panel', 'drawer-dock'); actualizarFab(); }
export function alternarAcople() { document.body.classList.toggle('drawer-dock'); document.body.classList.add('con-panel'); actualizarFab(); }
export function actualizarFab() {
  const fab = $('#fab');
  if (!fab) return;
  const id = app.db.ui.casoActivo;
  const abierto = document.body.classList.contains('con-panel');
  fab.hidden = abierto;
  const paso = app.db.ui.pasoActivo;
  fab.innerHTML = id
    ? `<span class="fab-k">Suite QA</span><b>${esc(id)}</b>${paso ? `<span>· Paso ${esc(paso)}</span>` : ''}<span class="fab-e e-${clsEst(estadoCaso(id))}">${esc(estadoCaso(id))}</span>`
    : `<span class="fab-k">Suite QA</span><b>${app.casos.length} casos</b>`;
}

function panelVacio() {
  const rEx = resumenSuite(app.plan.casos);
  const rSim = resumenSuite(app.ext.casos);
  return `<div class="pn-empty">
    <h3>Suite QA del simulador</h3>
    <p>Elija un caso en la lista para ver precondición, criterio de verificación y los pasos literales del Excel, registrar evidencias y marcar resultados.</p>
    <div class="pn-kpis">${[['Plan E2E (Excel)', rEx], ['Suite simulador', rSim]].map(([t, r]) => `<div><b>${t}</b><span>${r.ok}/${r.total} OK · ${r.fal} Falla · ${r.blo} Bloqueado</span><div class="bar"><i style="width:${r.total ? (r.ok / r.total) * 100 : 0}%"></i></div></div>`).join('')}</div>
    <div class="pn-acts">
      <button class="btn pri" id="pv_auto">Autoprueba de todos los casos</button>
      <button class="btn" id="pv_ev">Evidencias y exportación</button>
      <button class="btn" id="pv_snap">Snapshots</button>
    </div>
    <p class="pn-src">Datos y reglas de simulación ficticios (práctica / portfolio).</p>
  </div>`;
}
const resumenSuite = (casos) => {
  const ests = casos.map((c) => estadoCaso(c.id));
  return { total: casos.length, ok: ests.filter((e) => e === 'OK').length, fal: ests.filter((e) => e === 'Falla').length, blo: ests.filter((e) => e === 'Bloqueado').length };
};
function bindPanelVacio(el) {
  $('#pv_auto', el).addEventListener('click', () => {
    let ok = 0;
    for (const c of app.casos) if (autoprueba(c.id).coincide) ok++;
    const r = { ok: true, docs: [], mensajes: [{ tipo: ok === app.casos.length ? 'S' : 'W', texto: `Autoprueba: ${ok}/${app.casos.length} casos coinciden con el resultado esperado.` }] };
    registrar('SANDBOX', 'Autoprueba de todos los casos', r);
    estado(r.mensajes);
    renderLista();
  });
  $('#pv_ev', el).addEventListener('click', () => { if (!document.body.classList.contains('drawer-dock')) cerrarSuite(); vista('EVIDENCIAS'); });
  $('#pv_snap', el).addEventListener('click', () => { if (!document.body.classList.contains('drawer-dock')) cerrarSuite(); vista('SNAPSHOTS'); });
}

// ---------------------------------------------------------------- Exportación de evidencias (drawer y Auditoría QA)
function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export async function exportarEvidencias(f) {
  const rep = construirReporte(app.db, app.plan, app.ext);
  const sello = rep.generado.replace(/[-:]/g, '').slice(0, 15);
  const [cont, tipo] = f === 'md' ? [aMarkdown(rep), 'text/markdown'] : f === 'csv' ? [aCSV(rep), 'text/csv'] : [JSON.stringify(rep, null, 2), 'application/json'];
  descargar(`reporte-evidencias-${sello}.${f}`, cont, `${tipo};charset=utf-8`);
  try { await api('db', { method: 'PUT', body: app.db }); const r = await api(`export/${f}`, { method: 'POST' }); estado([{ tipo: 'S', texto: `Reporte ${f.toUpperCase()} descargado y guardado en ${r.archivo}.` }]); } catch { estado([{ tipo: 'W', texto: 'Reporte descargado (sin copia en disco: servidor no disponible).' }]); }
}

async function marcarCaso(id, est) {
  const rc = app.db.resultados.casos[id];
  rc.estado = est;
  rc.observacion = $('#pn_obs')?.value ?? rc.observacion;
  rc.actualizado = new Date().toISOString();
  guardar();
  renderLista();
  renderPanel();
  app.onResultado?.();
  if (est === 'OK') await crearSnapshot(`Después de ${id} (automático)`, 'auto', id, true);
}

// ---------------------------------------------------------------- Snapshots / preparar / autoprueba
export async function crearSnapshot(nombre, tipo, caso, silencioso = false) {
  try {
    await api('snapshots', { method: 'POST', body: { nombre, tipo, caso, sistema: app.db.sistema, referencias: app.db.referencias, resultados: tipo === 'manual' ? app.db.resultados : null } });
    if (!silencioso) estado([{ tipo: 'S', texto: `Snapshot "${nombre}" guardado en data/snapshots/.` }]);
  } catch (e) {
    if (!silencioso) estado([{ tipo: 'E', texto: `No se pudo guardar el snapshot (¿servidor detenido?): ${e.message}` }]);
  }
}

export async function prepararEstado(id) {
  const deps = A.cierreDependencias(app.casos, id);
  const ok = await confirmar(`Preparar estado para ${id}`, `Se reemplaza el estado del sistema (maestros, documentos, stock y series) por el <b>seed inicial</b> y se ejecutan automáticamente con los valores del Excel: <b>${deps.join(', ') || 'ninguna dependencia'}</b>.<br><br>Los estados y observaciones de los casos <b>se conservan</b>. Antes se guarda un snapshot de respaldo. La configuración de reglas actual se mantiene.`);
  if (!ok) return;
  await crearSnapshot(`Respaldo antes de preparar ${id}`, 'auto', null, true);
  const base = clone(app.seed.sistema);
  base.config = clone(app.db.sistema.config);
  const prep = A.prepararEstado(base, app.casos, id);
  if (!prep.ok) { estado([{ tipo: 'E', texto: prep.error }]); return; }
  const ultimos = {};
  for (const [k, v] of Object.entries(prep.ctx)) if (CTX_ULT[k]) ultimos[CTX_ULT[k]] = v;
  reemplazarSistema(prep.sistema, { ctx: prep.ctx, ultimos, preparadoPara: id });
  const r = { ok: true, mensajes: [{ tipo: 'S', texto: `Estado preparado para ${id}: seed + ${deps.join(', ') || 'sin dependencias'} (autopiloto).` }, ...Object.entries(prep.ctx).map(([k, v]) => ({ tipo: 'I', texto: `${CTX_TXT[k] || k}: ${v}` }))], docs: [] };
  const pasoPrev = app.db.ui.pasoActivo;
  app.db.ui.pasoActivo = null;
  registrar('SANDBOX', `Preparar estado para ${id}`, r);
  app.db.ui.pasoActivo = pasoPrev;
  estado(r.mensajes);
  guardar();
  app.onCambio?.(true);
  renderPanel();
}

export function autoprueba(id) {
  const base = clone(app.seed.sistema);
  base.config = clone(app.db.sistema.config);
  const r = A.autoprueba(base, app.casos, id);
  (app.db.resultados.autopruebas ||= {})[id] = { ...r, ts: new Date().toISOString() };
  guardar();
  return r;
}

export async function dialogoRestaurar(id) {
  let snaps = [];
  try { snaps = await api('snapshots'); } catch { estado([{ tipo: 'E', texto: 'Servidor no disponible: no se pueden listar snapshots.' }]); return; }
  const deps = A.cierreDependencias(app.casos, id);
  const rel = snaps.filter((s) => s.caso === id || deps.includes(s.caso));
  const lista = (rel.length ? rel : snaps).slice(0, 25);
  const html = `<p>${rel.length ? `Snapshots relacionados con ${id} y sus dependencias (${deps.join(', ') || '—'}):` : 'No hay snapshots relacionados; se muestran los últimos.'}</p>
    ${lista.length ? `<select id="rs_sel" size="8" style="width:100%">${lista.map((s) => `<option value="${s.id}">${esc(s.creado.slice(0, 19).replace('T', ' '))} · ${esc(s.nombre)}</option>`).join('')}</select>` : '<div class="vacio">Sin snapshots.</div>'}
    <p><small>Se restaura solo el estado del sistema (maestros, documentos, stock). Los resultados de los casos se conservan. Alternativa: <b>Preparar estado</b> (seed + dependencias automáticas).</small></p>`;
  const sel = await modal(`Restaurar antes de ${id}`, html, [{ txt: 'Cancelar', valor: null }, { txt: 'Seed inicial', valor: 'seed' }, { txt: 'Restaurar seleccionado', valor: 'sel', primario: true }]);
  if (sel === 'seed') return restaurarSeed(true);
  if (sel !== 'sel') return;
  const idSnap = document.getElementById('rs_sel')?.value || lista[0]?.id;
  if (idSnap) await restaurarSnapshot(idSnap, false);
}

export async function restaurarSnapshot(idSnap, conResultados) {
  const s = await api(`snapshots/${idSnap}`);
  await crearSnapshot('Respaldo antes de restaurar', 'auto', null, true);
  reemplazarSistema(s.sistema, s.referencias || {});
  if (conResultados && s.resultados) app.db.resultados = s.resultados;
  registrar('SANDBOX', `Restaurar snapshot "${s.nombre}"`, { ok: true, mensajes: [{ tipo: 'S', texto: `Snapshot "${s.nombre}" restaurado${conResultados && s.resultados ? ' (incluye resultados)' : ''}.` }], docs: [] });
  estado([{ tipo: 'S', texto: `Snapshot "${s.nombre}" restaurado.` }]);
  guardar();
  app.onCambio?.(true);
}

export async function restaurarSeed(conservarResultados) {
  const ok = await confirmar('Restaurar seed inicial', conservarResultados ? 'El sistema vuelve al estado inicial (precondiciones). Los resultados de casos y evidencias se conservan.' : 'Se restaura TODO: sistema, resultados (todos Pendiente) y evidencias.');
  if (!ok) return;
  await crearSnapshot('Respaldo antes de restaurar seed', 'manual', null, true);
  let db;
  try { db = await api('reset', { method: 'POST', body: { conservarResultados } }); } catch { db = conservarResultados ? { ...app.db, sistema: clone(app.seed.sistema), referencias: {} } : clone(app.seed); }
  if (conservarResultados) db.sistema.config = db.sistema.config || app.db.sistema.config;
  app.db = db;
  registrar('SANDBOX', 'Restaurar seed inicial', { ok: true, mensajes: [{ tipo: 'S', texto: `Seed inicial restaurado${conservarResultados ? ' (resultados conservados)' : ' (todo)'}.` }], docs: [] });
  estado([{ tipo: 'S', texto: 'Seed inicial restaurado.' }]);
  guardar();
  app.onCambio?.(true);
}
