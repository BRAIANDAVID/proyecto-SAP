// Vistas no transaccionales: Inicio, Casos, Catálogo, Datos, Snapshots, Configuración, Evidencias, Smoke
import * as M from '../engine/engine.js';
import { SIMULADAS, tcodesDeTexto } from '../engine/tcodes.js';
import { resumen, AVISO } from '../engine/report.js';
import { ejecutarSmoke } from '../engine/smoke.js';
import { app, S, $, $$, esc, val, F, grupo, botones, nota, tabla, abrir, api, estado, guardar, confirmar, render, registrar } from './core.js';
import { seleccionarCaso, estadoCaso, autoprueba, crearSnapshot, restaurarSnapshot, restaurarSeed, renderPanel, renderLista, exportarEvidencias, abrirSuite } from './panel.js';
import { VISTAS_QA, ESPACIOS } from './catalog.js';
import { vInicioLaunchpad, vEspacio } from './launchpad.js';

const txBtns = (texto) => tcodesDeTexto(texto).map((t) => `<button class="tx-btn" data-tx="${t}">/n${t}</button>`).join(' ');
const bindTx = (el) => $$('.tx-btn[data-tx]', el).forEach((b) => b.addEventListener('click', () => abrir(b.dataset.tx)));
const pillEst = (e) => `<span class="pill est-${e}">${e}</span>`;

// ---------------------------------------------------------------- Precondiciones evaluadas en vivo
function evaluarPrecondicion(n) {
  const s = S();
  const m1 = s.maestros.materiales['MAT-TST-0001'], m2 = s.maestros.materiales['MAT-TST-0002'];
  const st1 = s.stock.filter((x) => x.material === 'MAT-TST-0001' && !x.especial).reduce((a, x) => a + x.cantidad, 0);
  switch (n) {
    case 1: return [true, `Usuario de práctica ${s.meta.usuario} (sandbox local)`];
    case 2: return [!!s.org.tiposMaterial.MAT1, 'MAT1 y GRP-TST configurados'];
    case 3: return [['CT01', 'CT02', 'CT03'].every((c) => s.org.centros[c]), 'CT01/A001 (Norte), CT02/A002 (Sur), CT03/EW03 (EWM)'];
    case 4: return [!!s.org.orgCompras['ORG-TST'], 'ORG-TST, G01, SOC-TST'];
    case 5: return [true, `Estrategia simulada: ${s.config.estrategiaSolPed === 'simple' ? '1 código' : '2 códigos'}`];
    case 6: return [!!(s.maestros.proveedores['PRV-TST-1001'] && s.maestros.proveedores['PRV-TST-2002']), 'PRV-TST-1001 y PRV-TST-2002'];
    case 7: return [!!m1?.perfilSerie, m1 ? (m1.perfilSerie ? `Perfil ${m1.perfilSerie}` : 'MAT-TST-0001 sin perfil de serie') : 'Se cumple al ejecutar E2E-001'];
    case 8: return [!!m2?.gestionLotes && !!s.maestros.lotes['MAT-TST-0002|LT-TST-99']?.bloqueado, m2 ? 'Lotes LT-TST-01 y LT-TST-99 (bloqueado)' : 'Lotes precargados; falta MAT-TST-0002 (E2E-002)'];
    case 9: return [!!s.maestros.ewm.EW03.ubicaciones['BIN-TST-01'] && !s.maestros.ewm.EW03.ubicaciones['BIN-NOEXISTE'], 'BIN-TST-01 creada; BIN-NOEXISTE no existe'];
    case 10: return [!!s.maestros.centrosCoste['CC-TST-01'], 'CC-TST-01 en SOC-TST'];
    case 11: return [true, s.org.movimientos.join(', ')];
    case 12: return [st1 >= 2, `Stock actual MAT-TST-0001: ${M.fmtQ(st1)} (se cumple tras E2E-016)`];
    default: return [false, ''];
  }
}

function vResumenQA(el) {
  const p = app.plan;
  const rEx = resumen(p.casos, app.db.resultados);
  const rSim = resumen(app.ext.casos, app.db.resultados);
  el.innerHTML = `<div class="hero"><h1>Simulador SAP S/4HANA · MM + EWM</h1><p>Sandbox local y offline para practicar el <b>Plan E2E estándar MM / EWM</b> (34 casos, 94 pasos) con transacciones simuladas.</p>
    <div class="aviso-grande">⚠️ ${esc(AVISO)}</div></div>
    <div class="kpis">${[['Casos del Excel', rEx['Total de casos']], ['OK', rEx.OK], ['Falla', rEx.Falla], ['Bloqueado', rEx.Bloqueado], ['Pendientes', rEx.Pendientes], ['% casos OK', `${rEx['% casos OK']} %`], ['Suite simulador', `${rSim.OK}/${rSim['Total de casos']} OK`]].map(([k, v]) => `<div class="kpi"><div class="kv">${esc(v)}</div><div class="kk">${esc(k)}</div></div>`).join('')}</div>
    <div class="cols2">
      ${grupo('Leyenda (hoja Leyenda, literal)', `<div class="leyenda">${p.leyenda.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`)}
      ${grupo('Resumen (hoja Resumen: valores del Excel vs. ejecución actual)', tabla([['indicador', 'Indicador'], ['cantidad', 'Excel'], ['actual', 'Sandbox']], p.resumen.map((x) => ({ ...x, actual: x.indicador === 'Total de pasos documentados' ? p.pasos.length : x.indicador === 'Transacciones listadas' ? p.transacciones.length : x.indicador === '% casos OK' ? rEx['% casos OK'] : rEx[x.indicador] ?? '' }))))}
    </div>
    ${grupo('Precondiciones (hoja Precondiciones) — verificación en vivo en el sandbox', tabla([['num', '#'], ['texto', 'Precondición general'], ['comoVerificar', 'Cómo verificarla', (v) => `${esc(v)} ${txBtns(v)}`], ['ok', 'Sandbox', (v, x) => `${v ? '<span class="pill p-S">✔ Cumple</span>' : '<span class="pill p-W">Pendiente</span>'} <small>${esc(x.det)}</small>`]], p.precondiciones.map((x) => { const [ok, det] = evaluarPrecondicion(x.num); return { ...x, ok, det }; })))}
    ${grupo('Cómo empezar', `<ol class="pasos-inicio"><li>Abra la <b>Suite QA</b> (botón de la barra superior o botón flotante) y elija un caso (orden E2E-001 → E2E-034). El drawer muestra precondición, criterio y los pasos literales del Excel.</li><li>Pulse <b>Activar</b> en un paso y abra la transacción con su botón <code>/nXXXX</code> o escribiéndola en el campo de búsqueda (<code>/nMIGO</code>). Cada mensaje queda como evidencia del paso. Con <b>Acoplar</b> el drawer queda fijo a la derecha mientras trabaja.</li><li>Marque el estado de cada paso y del caso (Pendiente / OK / Falla / Bloqueado) y registre el <i>Resultado real / observación</i>.</li><li>Para casos con dependencias ya consumidas (E2E-022, E2E-027, E2E-030…) use <b>Preparar estado</b> o <b>Restaurar…</b>.</li><li>Exporte el reporte en <b>Evidencias</b> (JSON / Markdown / CSV).</li></ol>`)}`;
  bindTx(el);
}

function vCasos(el) {
  const filas = app.casos.map((c) => ({ ...c, est: estadoCaso(c.id), auto: app.db.resultados.autopruebas?.[c.id], suiteTxt: c.suite ? 'Simulador' : 'Excel' }));
  el.innerHTML = botones([['ca_auto', 'Autoprueba de todos los casos (aislada)', 'pri']]) + nota('La autoprueba ejecuta cada caso sobre una copia (seed + dependencias) con los valores del Excel y compara con el resultado esperado. Valida el simulador; no marca los casos ni reemplaza la ejecución manual.', 'info') +
    tabla([['id', 'ID'], ['suiteTxt', 'Suite'], ['orden', 'Orden'], ['modulo', 'Módulo'], ['proceso', 'Proceso'], ['tipo', 'Tipo'], ['dependeDeTexto', 'Depende de'], ['est', 'Estado', pillEst], ['auto', 'Autoprueba', (a) => (a ? (a.coincide ? '<span class="pill p-S">coincide</span>' : '<span class="pill p-E">no coincide</span>') : '—')], ['x', 'Resultado real / observación', (v, x) => esc(app.db.resultados.casos[x.id]?.observacion || '')]], filas, { click: true });
  $$('tr.clic', el).forEach((tr) => tr.addEventListener('click', () => { seleccionarCaso(filas[tr.dataset.i].id); abrirSuite(); }));
  $('#ca_auto').addEventListener('click', () => {
    let ok = 0;
    for (const c of app.casos) if (autoprueba(c.id).coincide) ok++;
    registrar('SANDBOX', 'Autoprueba de todos los casos', { ok: true, mensajes: [{ tipo: ok === app.casos.length ? 'S' : 'W', texto: `Autoprueba: ${ok}/${app.casos.length} casos coinciden con el resultado esperado.` }], docs: [] });
    estado([{ tipo: ok === app.casos.length ? 'S' : 'W', texto: `Autoprueba: ${ok}/${app.casos.length} casos coinciden con el resultado esperado.` }]);
    render(); renderPanel();
  });
}

function vCatalogo(el) {
  const filas = app.plan.transacciones.map((t) => ({ ...t, sim: tcodesDeTexto(t.transaccion) }));
  const nSim = Object.keys(SIMULADAS).length;
  el.innerHTML = nota(`Hoja Transacciones literal (${filas.length} filas). ${nSim} transacciones están simuladas; el resto se muestra solo como catálogo.`, 'info') +
    tabla([['area', 'Área'], ['transaccion', 'Transacción'], ['descripcion', 'Descripción'], ['usadaEnPlan', 'Usada en el plan'], ['notas', 'Notas'], ['sim', 'Simulador', (v) => (v.length ? v.map((t) => `<button class="tx-btn" data-tx="${t}">/n${t}</button>`).join(' ') : '<span class="pill p-I">Solo catálogo</span>')]], filas);
  bindTx(el);
}

function vDatos(el) {
  el.innerHTML = grupo('Datos ficticios (hoja Datos_ficticios, literal)', tabla([['concepto', 'Concepto'], ['valor', 'Valor ficticio'], ['uso', 'Uso']], app.plan.datosFicticios)) +
    grupo('Datos agregados por el simulador (ficticios)', tabla([['c', 'Concepto'], ['v', 'Valor'], ['u', 'Motivo']], [
      { c: 'Material solo serializado', v: 'MAT-TST-0004', u: 'Transformador genérico de prueba (SIM-MAT-01). En E2E-005 el número se usa sin grabar.' },
      { c: 'Series del transformador', v: 'SN-TRF-0001, SN-TRF-0002', u: 'SIM-MAT-02' },
      { c: 'Grupo de artículos', v: 'GRP-TST', u: 'El Excel dice "grupo de artículos de prueba" sin código' },
      { c: 'Sector', v: 'TST', u: 'El Excel no define el sector' },
      { c: 'Perfil de nº de serie', v: 'SER-TST', u: 'Precondición 7 (perfil activo) sin código' },
      { c: 'Clase de SolPed / contrato', v: 'SOLP / CPRO', u: 'Literal del Excel ("según versión")' },
      { c: 'Zonas EWM', v: 'ZONA-EM, ZONA-SM', u: 'Zonas de entrada/salida para el flujo EWM' },
      { c: 'Identificador externo', v: 'EXT-TST-0001', u: 'E2E-030 ("identificador externo de prueba")' },
      { c: 'Rangos de números', v: 'SolPed 1000000x · Contrato 46000000xx · Pedido 45000000xx · Doc. material 49000000xx', u: 'Numeración ficticia del sandbox' },
    ]));
}

async function vSnapshots(el) {
  el.innerHTML = grupo('Crear snapshot', [F.txt('Nombre', 'sn_n', `Snapshot ${new Date().toLocaleString('es-AR')}`)].join('') + '<div class="fld"><label>&nbsp;</label><button class="btn pri" id="sn_cr">Crear (incluye resultados)</button></div>') +
    grupo('Restaurar seed inicial (data/seed-initial.json)', '<div class="fld"><button class="btn" id="sn_seed1">Sistema al seed (conservar resultados)</button></div><div class="fld"><button class="btn peligro" id="sn_seed2">Todo al seed (resultados a Pendiente)</button></div>') +
    '<div id="sn_l">Cargando…</div>';
  $('#sn_cr').addEventListener('click', async () => { await crearSnapshot(val('sn_n'), 'manual', null); vSnapshots(el); });
  $('#sn_seed1').addEventListener('click', () => restaurarSeed(true));
  $('#sn_seed2').addEventListener('click', () => restaurarSeed(false));
  let snaps;
  try { snaps = await api('snapshots'); } catch { $('#sn_l').innerHTML = '<div class="vacio">Servidor no disponible.</div>'; return; }
  $('#sn_l').innerHTML = grupo(`Snapshots guardados (${snaps.length}) · data/snapshots/`, tabla([['creado', 'Fecha', (v) => esc(v.slice(0, 19).replace('T', ' '))], ['nombre', 'Nombre'], ['tipo', 'Tipo'], ['caso', 'Caso'], ['incluyeResultados', 'Con resultados', (v) => (v ? '☑' : '☐')], ['id', 'Acciones', (v, x) => `<button class="btn sm" data-r="${v}">Restaurar sistema</button>${x.incluyeResultados ? ` <button class="btn sm" data-rr="${v}">+ resultados</button>` : ''} <button class="btn sm peligro" data-d="${v}">Borrar</button>`]], snaps, { vacio: 'Sin snapshots.' }));
  $$('[data-r]', el).forEach((b) => b.addEventListener('click', async () => { if (await confirmar('Restaurar snapshot', 'Se reemplaza el estado del sistema. Los resultados de los casos se conservan.')) { await restaurarSnapshot(b.dataset.r, false); vSnapshots(el); } }));
  $$('[data-rr]', el).forEach((b) => b.addEventListener('click', async () => { if (await confirmar('Restaurar snapshot con resultados', 'Se reemplaza el estado del sistema Y los resultados de los casos.')) { await restaurarSnapshot(b.dataset.rr, true); vSnapshots(el); } }));
  $$('[data-d]', el).forEach((b) => b.addEventListener('click', async () => { if (await confirmar('Borrar snapshot', 'El archivo se elimina de data/snapshots/.')) { await api(`snapshots/${b.dataset.d}`, { method: 'DELETE' }); vSnapshots(el); } }));
}

function vConfig(el) {
  const c = S().config;
  const radio = (r) => `<div class="regla"><div><b>${esc(r.caso)}</b> · ${esc(r.texto)}</div>
    <label><input type="radio" name="${r.clave}" value="estandar"${c[r.clave] !== 'estricto' ? ' checked' : ''}> Estándar — ${esc(r.estandar)}</label>
    <label><input type="radio" name="${r.clave}" value="estricto"${c[r.clave] === 'estricto' ? ' checked' : ''}> Estricto — ${esc(r.estricto)}</label></div>`;
  el.innerHTML = nota('Estas reglas NO son configuración real de SAP: son interruptores del sandbox para los pasos que el Excel describe como "advierte o bloquea según configuración". Los mensajes generados llevan la etiqueta "Regla simulada del sandbox".') +
    grupo('Reglas "advierte o bloquea según configuración"', app.ext.reglasConfigurables.map(radio).join('') + F.txt('Tolerancia por exceso en EM (%) — modo estricto E2E-018', 'cf_tol', c.toleranciaExcesoEM)) +
    grupo('Otras reglas del sandbox', [
      F.sel('Estrategia de liberación de SolPed (Precondición 5)', 'cf_est', [['dos_codigos', 'Dos códigos (01, 02)'], ['simple', 'Liberación simple (01)']], c.estrategiaSolPed, { hint: 'Afecta a SolPed nuevas' }),
      F.chk('Pedido general sujeto a liberación (ME29N, E2E-015)', 'cf_lib', c.pedidoConLiberacion),
      F.chk('Crear automáticamente números de serie inexistentes al contabilizar EM / grabar entrega entrante', 'cf_ser', c.seriesAutoEnEM),
    ].join('')) + botones([['cf_gr', 'Guardar configuración', 'pri'], ['cf_def', 'Valores por defecto']]);
  const guardarCfg = (nueva) => {
    Object.assign(S().config, nueva);
    registrar('SANDBOX', 'Configuración de reglas', { ok: true, mensajes: [{ tipo: 'S', texto: `Configuración: E2E-009=${S().config.modoE2E009}, E2E-012=${S().config.modoE2E012}, E2E-018=${S().config.modoE2E018}, tolerancia=${S().config.toleranciaExcesoEM} %, estrategia SolPed=${S().config.estrategiaSolPed}, pedido con liberación=${S().config.pedidoConLiberacion}, series automáticas=${S().config.seriesAutoEnEM}.` }], docs: [] });
    estado(app.db.evidencias.at(-1).mensajes);
    guardar(); vConfig(el); renderPanel();
  };
  $('#cf_gr').addEventListener('click', () => guardarCfg({
    ...Object.fromEntries(app.ext.reglasConfigurables.map((r) => [r.clave, $(`input[name="${r.clave}"]:checked`).value])),
    toleranciaExcesoEM: Math.max(0, Number(val('cf_tol').replace(',', '.')) || 0), estrategiaSolPed: val('cf_est'), pedidoConLiberacion: $('#cf_lib').checked, seriesAutoEnEM: $('#cf_ser').checked,
  }));
  $('#cf_def').addEventListener('click', () => guardarCfg(M.CONFIG_DEFECTO()));
}

function vEvidencias(el) {
  const ev = [...app.db.evidencias].reverse();
  el.innerHTML = grupo('Exportar reporte de evidencias', `<div class="toolbar">${['json', 'md', 'csv'].map((f) => `<button class="btn pri" data-f="${f}">Exportar ${f.toUpperCase()}</button>`).join('')}</div><small>Se descarga en el navegador y se guarda una copia en la carpeta <code>evidencias/</code> del proyecto.</small>`) +
    grupo(`Registro de evidencias (${ev.length})`, tabla([['id', '#'], ['ts', 'Fecha', (v) => esc(v.slice(0, 19).replace('T', ' '))], ['caso', 'Caso'], ['paso', 'Paso'], ['tcode', 'Transacción'], ['accion', 'Acción'], ['ok', 'OK', (v) => (v ? '✔' : '✖')], ['mensajes', 'Mensajes', (v) => v.map((m) => `<div class="m-${m.tipo}">[${m.tipo}] ${esc(m.texto)}</div>`).join('')], ['docs', 'Documentos', (v, x) => (x.ok ? v.map((d) => `${esc(d.tipo)} <b>${esc(d.numero)}</b>`).join('<br>') : '')]], ev.slice(0, 400), { vacio: 'Sin evidencias registradas.' })) +
    botones([['ev_clr', 'Vaciar registro de evidencias', 'peligro']]);
  $$('[data-f]', el).forEach((b) => b.addEventListener('click', () => exportarEvidencias(b.dataset.f)));
  $('#ev_clr').addEventListener('click', async () => { if (await confirmar('Vaciar evidencias', 'Se eliminan todas las evidencias registradas (los estados de casos se conservan).')) { app.db.evidencias = []; guardar(); vEvidencias(el); renderPanel(); } });
}

function vSmoke(el) {
  const res = app.db.resultados.smoke || {};
  el.innerHTML = nota('Smoke tests AGREGADOS para la suite del simulador (no forman parte del Excel). Se ejecutan sobre copias del seed: no modifican el estado actual.', 'info') + botones([['sm_go', 'Ejecutar smoke tests', 'pri']]) +
    tabla([['id', 'ID'], ['titulo', 'Smoke test'], ['descripcion', 'Qué verifica'], ['r', 'Resultado', (v, x) => (res[x.id] ? `${res[x.id].ok ? '<span class="pill p-S">OK</span>' : '<span class="pill p-E">Falla</span>'} <small>${esc(res[x.id].detalle)} · ${res[x.id].ms} ms</small>` : '—')]], app.ext.smoke);
  $('#sm_go').addEventListener('click', () => {
    const rs = ejecutarSmoke(app.plan, app.ext, app.seed.sistema);
    app.db.resultados.smoke = Object.fromEntries(rs.map((r) => [r.id, r]));
    const ok = rs.filter((r) => r.ok).length;
    registrar('SANDBOX', 'Smoke tests', { ok: true, mensajes: rs.map((r) => ({ tipo: r.ok ? 'S' : 'E', texto: `${r.id} ${r.titulo}: ${r.ok ? 'OK' : 'Falla'} — ${r.detalle}` })), docs: [] });
    estado([{ tipo: ok === rs.length ? 'S' : 'E', texto: `Smoke tests: ${ok}/${rs.length} OK.` }]);
    guardar(); vSmoke(el);
  });
}

// Pestaña "Auditoría QA": subnavegación propia sobre las vistas de la suite.
function enQA(id, fn) {
  return (el, p) => {
    el.innerHTML = `<div class="pg-h"><h1>Auditoría QA</h1><p>Plan E2E del Excel, suite del simulador, evidencias, snapshots y reglas configurables del sandbox. <b>Datos y reglas ficticios.</b></p></div>
      <div class="ftabs qa-tabs">${VISTAS_QA.map(([v, t]) => `<button class="${v === id ? 'on' : ''}" data-qa="${v}">${t}</button>`).join('')}</div><div class="qa-body"></div>`;
    $$('[data-qa]', el).forEach((b) => b.addEventListener('click', () => { app.actual = { tipo: 'vista', id: b.dataset.qa, params: {} }; render(); }));
    fn($('.qa-body', el), p);
  };
}

export const VISTAS = {
  INICIO: { render: vInicioLaunchpad },
  ...Object.fromEntries(ESPACIOS.filter((e) => e.grupos).map((e) => [e.id, { render: vEspacio(e.id) }])),
  QA: { render: enQA('QA', vResumenQA) }, CASOS: { render: enQA('CASOS', vCasos) }, CATALOGO: { render: enQA('CATALOGO', vCatalogo) }, DATOS: { render: enQA('DATOS', vDatos) },
  SNAPSHOTS: { render: enQA('SNAPSHOTS', vSnapshots) }, CONFIG: { render: enQA('CONFIG', vConfig) }, EVIDENCIAS: { render: enQA('EVIDENCIAS', vEvidencias) }, SMOKE: { render: enQA('SMOKE', vSmoke) },
};
export { renderLista };
