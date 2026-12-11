// Pantallas MM: datos maestros (MM01/02/03, MSC1N/2N, IQ01/03) y compras (ME51N…ME29N)
import * as M from '../engine/engine.js';
import { app, S, $, $$, esc, val, chk, F, grupo, botones, nota, tabla, tabs, activarTabs, on, ejecutar, estado, ultimo, abrir, refrescarListas } from './core.js';

const opts = (obj) => Object.entries(obj).map(([k, t]) => [k, `${k} – ${typeof t === 'string' ? t : t.descripcion || t.nombre || ''}`]);
const kv = (pares) => `<div class="grid">${pares.map(([k, v]) => F.ro(k, v)).join('')}</div>`;

// ====================================================================== MM01
const mm01 = { fase: 'inicial', datos: {} };
function renderMM01(el) {
  const s = S();
  if (mm01.fase === 'inicial') {
    el.innerHTML = grupo('Pantalla inicial', [
      F.txt('Material', 'm_mat', mm01.datos.material || '', { req: true, ph: 'MAT-TST-0001' }),
      F.sel('Sector', 'm_sector', opts(s.org.sectores), 'TST', { req: true }),
      F.sel('Tipo de material', 'm_tipo', opts(s.org.tiposMaterial), 'MAT1', { req: true }),
      F.sel('Plantilla de perfil (ayuda del simulador)', 'm_plant', Object.entries(M.PLANTILLAS_MATERIAL).map(([k, p]) => [k, p.etiqueta]), mm01.datos.plantilla || 'ninguno'),
    ].join('')) +
      grupo('Selección de vistas', [F.chk('Datos básicos 1/2 (obligatoria)', 'v_bas', true), F.chk('Compras', 'v_com', true), F.chk('Contabilidad 1', 'v_con', true), F.chk('Almacén (centro / almacén)', 'v_alm', true)].join('')) +
      nota('Las plantillas solo precargan el perfil de nº de serie y la gestión de lotes. Perfiles: Serializado + Lote (MAT-TST-0001), Solo lote (MAT-TST-0002), Sin serie ni lote (MAT-TST-0003), Solo serializado sin lote (MAT-TST-0004).', 'info') +
      botones([['m_cont', '▶ Continuar (Enter)', 'pri'], ['m_salir', '✖ Cancelar']]);
    $('#v_bas').disabled = true;
    on('m_salir', () => ejecutar('MM01', 'Cancelar', () => ({ ok: true, mensajes: [{ tipo: 'I', texto: `Salida sin grabar${val('m_mat') ? `: no se crea registro nuevo para ${M.up(val('m_mat'))}` : ''}.` }], docs: [] })));
    on('m_cont', () => {
      const r = ejecutar('MM01', 'Pantalla inicial', () => M.mm01Inicial(S(), { material: val('m_mat'), tipo: val('m_tipo') }));
      if (!r.ok) return;
      Object.assign(mm01.datos, { material: M.up(val('m_mat')), tipo: val('m_tipo'), sector: val('m_sector'), plantilla: val('m_plant'), vistas: { com: chk('v_com'), con: chk('v_con'), alm: chk('v_alm') } });
      mm01.fase = 'datos';
      renderMM01(el);
    });
    return;
  }
  const d = mm01.datos;
  const p = M.PLANTILLAS_MATERIAL[d.plantilla];
  const pestañas = [['bas', 'Datos básicos 1/2', grupo('Datos generales', [
    F.ro('Material', d.material), F.ro('Tipo de material', d.tipo),
    F.txt('Descripción (denominación)', 'm_desc', '', { req: true }),
    F.txt('UM base', 'm_um', '', { req: true, ph: 'PI', hint: 'Unidad de medida base (PI = Pieza)' }),
    F.txt('Grupo de artículos', 'm_ga', '', { req: true, ph: 'GRP-TST', hint: 'Código ficticio: el Excel solo dice "grupo de artículos de prueba"' }),
  ].join(''))]];
  if (d.vistas.com) pestañas.push(['com', 'Compras', grupo('Datos de compras', [F.txt('Grupo de compras', 'm_gc', 'G01', { req: true }), F.txt('UM de pedido', 'm_ump', 'PI')].join(''))]);
  if (d.vistas.con) pestañas.push(['con', 'Contabilidad 1', grupo('Valoración', [F.txt('Clase de valoración', 'm_cv', 'NUEVO', { req: true }), F.txt('Precio estándar', 'm_pr', '1000,00'), F.ro('Moneda', S().org.moneda)].join(''))]);
  pestañas.push(['alm', 'Almacén', (d.vistas.alm ? grupo('Centro / almacén', [F.txt('Centro', 'm_ce', 'CT01', { list: 'dl-centro', req: true }), F.txt('Almacén', 'm_al', 'A001', { list: 'dl-almacen', req: true })].join('')) : nota('Vista Almacén no seleccionada: solo se graban los controles de serie/lote.', 'info')) +
    grupo('Controles de serie y lote', [F.txt('Perfil de nº de serie', 'm_ps', p.perfilSerie, { ph: 'SER-TST (vacío = sin serie)' }), F.chk('Gestión de lotes (indicador de lote obligatorio)', 'm_lote', p.gestionLotes)].join(''))]);
  el.innerHTML = `<div class="sub">Material <b>${esc(d.material)}</b> · Plantilla: ${esc(p.etiqueta)}</div>` + tabs('mm01t', pestañas) + botones([['m_grabar', '💾 Grabar', 'pri'], ['m_cancel', '✖ Cancelar']]);
  activarTabs(el);
  on('m_grabar', () => {
    const vistas = {};
    if (d.vistas.com) vistas.compras = { grupoCompras: val('m_gc'), umPedido: val('m_ump') };
    if (d.vistas.con) vistas.contabilidad = { claseValoracion: val('m_cv'), precioEstandar: val('m_pr') };
    if (d.vistas.alm) vistas.almacen = { centro: val('m_ce'), almacen: val('m_al') };
    const r = ejecutar('MM01', 'Grabar', (o) => M.mm01Crear(S(), { material: d.material, tipo: d.tipo, sector: d.sector, descripcion: val('m_desc'), umBase: val('m_um'), grupoArticulos: val('m_ga'), perfilSerie: val('m_ps'), gestionLotes: chk('m_lote'), vistas }, o));
    if (r.ok) { mm01.fase = 'inicial'; mm01.datos = {}; renderMM01(el); estado(r.mensajes); }
  });
  on('m_cancel', () => {
    mm01.fase = 'inicial';
    ejecutar('MM01', 'Cancelar', () => ({ ok: true, mensajes: [{ tipo: 'I', texto: `Proceso cancelado: no se grabó el material ${d.material} (no se crea registro nuevo).` }], docs: [] }));
    renderMM01(el);
  });
}

// ====================================================================== MM02 / MM03
function renderMM02(el, p) {
  el.innerHTML = grupo('Material', F.txt('Material', 'mm_mat', p.material || ultimo('Material'), { list: 'dl-mat', req: true })) + botones([['mm_ld', '▶ Continuar', 'pri']]) + '<div id="mm_det"></div>';
  on('mm_ld', () => {
    const r = M.mm03(S(), val('mm_mat'));
    estado(r.mensajes);
    if (!r.ok) return;
    const m = r.datos;
    $('#mm_det').innerHTML = grupo('Datos modificables', [F.txt('Descripción', 'mm_desc', m.descripcion), F.txt('Perfil de nº de serie', 'mm_ps', m.perfilSerie), F.chk('Gestión de lotes', 'mm_lote', m.gestionLotes), m.vistas.contabilidad ? F.txt('Precio estándar', 'mm_pr', M.fmt(m.vistas.contabilidad.precioEstandar)) : ''].join('')) + botones([['mm_gr', '💾 Grabar', 'pri']]);
    on('mm_gr', () => ejecutar('MM02', 'Grabar', (o) => M.mm02Modificar(S(), m.material, { descripcion: val('mm_desc'), perfilSerie: val('mm_ps'), gestionLotes: chk('mm_lote'), ...(m.vistas.contabilidad ? { precioEstandar: val('mm_pr') } : {}) }, o)));
  });
}
function renderMM03(el, p) {
  el.innerHTML = grupo('Material', F.txt('Material', 'mv_mat', p.material || ultimo('Material'), { list: 'dl-mat', req: true })) + botones([['mv_ld', '▶ Visualizar', 'pri']]) + '<div id="mv_det"></div>';
  const ver = () => {
    const r = ejecutar('MM03', 'Visualizar', () => M.mm03(S(), val('mv_mat')));
    if (!r.ok) { $('#mv_det').innerHTML = ''; return; }
    const m = r.datos, v = m.vistas;
    const series = Object.values(S().maestros.series).filter((x) => x.material === m.material).length;
    $('#mv_det').innerHTML = tabs('mm03t', [
      ['bas', 'Datos básicos ✔', kv([['Material', m.material], ['Descripción', m.descripcion], ['Tipo', m.tipo], ['Sector', m.sector], ['UM base', m.umBase], ['Grupo de artículos', m.grupoArticulos], ['Creado', `${m.creado} · ${m.creadoPor}`]])],
      ['com', `Compras ${v.compras ? '✔' : '✖'}`, v.compras ? kv([['Grupo de compras', v.compras.grupoCompras], ['UM de pedido', v.compras.umPedido]]) : '<div class="vacio">Vista no creada.</div>'],
      ['con', `Contabilidad 1 ${v.contabilidad ? '✔' : '✖'}`, v.contabilidad ? kv([['Clase de valoración', v.contabilidad.claseValoracion], ['Precio estándar', `${M.fmt(v.contabilidad.precioEstandar)} ${v.contabilidad.moneda}`]]) : '<div class="vacio">Vista no creada.</div>'],
      ['alm', `Almacén ${v.almacen ? '✔' : '✖'}`, kv([['Centro', v.almacen?.centro || '—'], ['Almacén', v.almacen?.almacen || '—'], ['Perfil de nº de serie', m.perfilSerie || '(sin serie)'], ['Gestión de lotes', m.gestionLotes ? '☑ Activa (lote obligatorio)' : '☐ No'], ['Números de serie creados', series]])],
    ]);
    activarTabs($('#mv_det'));
  };
  on('mv_ld', ver);
  if (p.material) ver();
}

// ====================================================================== MSC1N / MSC2N
function renderMSC1N(el) {
  el.innerHTML = grupo('Crear lote', [F.txt('Material', 'l_mat', '', { list: 'dl-mat', req: true }), F.txt('Lote', 'l_lote', '', { req: true }), F.chk('Lote bloqueado (restringido)', 'l_bloq', false)].join('')) + botones([['l_gr', '💾 Grabar', 'pri']]);
  on('l_gr', () => ejecutar('MSC1N', 'Grabar', (o) => M.msc1nCrear(S(), { material: val('l_mat'), lote: val('l_lote'), bloqueado: chk('l_bloq') }, o)));
}
function renderMSC2N(el) {
  const lotes = Object.values(S().maestros.lotes);
  el.innerHTML = grupo('Modificar lote', [F.txt('Material', 'l2_mat', '', { list: 'dl-mat', req: true }), F.txt('Lote', 'l2_lote', '', { list: 'dl-lote', req: true }), F.chk('Lote bloqueado (restringido)', 'l2_bloq', false)].join('')) + botones([['l2_gr', '💾 Grabar', 'pri']]) +
    grupo('Lotes existentes', tabla([['material', 'Material'], ['lote', 'Lote'], ['bloqueado', 'Estado', (v) => (v ? '<span class="pill p-E">Bloqueado</span>' : '<span class="pill p-S">No restringido</span>')], ['origen', 'Origen']], lotes, { click: true }));
  $$('tr.clic', el).forEach((tr) => tr.addEventListener('click', () => { const l = lotes[tr.dataset.i]; $('#l2_mat').value = l.material; $('#l2_lote').value = l.lote; $('#l2_bloq').checked = l.bloqueado; }));
  on('l2_gr', () => { const r = ejecutar('MSC2N', 'Grabar', (o) => M.msc2nModificar(S(), { material: val('l2_mat'), lote: val('l2_lote'), bloqueado: chk('l2_bloq') }, o)); if (r.ok) renderMSC2N(el); });
}

// ====================================================================== IQ01 / IQ03
function renderIQ01(el) {
  el.innerHTML = grupo('Crear números de serie', [F.txt('Material', 'q_mat', ultimo('Material') || 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.area('Números de serie (uno por línea o separados por coma)', 'q_ser', '', { req: true, ph: 'SN-TST-0001\nSN-TST-0002' })].join('')) + botones([['q_gr', '💾 Grabar', 'pri']]);
  on('q_gr', () => ejecutar('IQ01', 'Grabar', (o) => M.iq01Crear(S(), { material: val('q_mat'), series: val('q_ser') }, o)));
}
function renderIQ03(el, p) {
  el.innerHTML = grupo('Selección', [F.txt('Material', 'q3_mat', p.material || '', { list: 'dl-mat' }), F.txt('Número de serie', 'q3_ser', '')].join('')) + botones([['q3_go', '▶ Ejecutar', 'pri']]) + '<div id="q3_res"></div>';
  const go = () => {
    const r = ejecutar('IQ03', 'Visualizar', () => M.iq03(S(), { material: val('q3_mat'), serie: val('q3_ser') }));
    const filas = r.datos || [];
    $('#q3_res').innerHTML = tabla([['material', 'Material'], ['serie', 'Nº de serie'], ['estado', 'Estado', (v) => `<span class="pill p-${v === 'ESTO' ? 'S' : v === 'AVLB' ? 'I' : 'W'}">${esc(M.ESTADO_SERIE[v])}</span>`], ['centro', 'Centro'], ['almacen', 'Almacén'], ['lote', 'Lote'], ['especial', 'Stock esp.', (v, x) => (v === 'O' ? `O · ${esc(x.proveedor)}` : '')], ['ewm', 'Ubicación EWM', (v) => (v ? `${esc(v.almacenEWM)}/${esc(v.ubicacion)}` : '')], ['entrega', 'Entrega']], filas, { click: true, vacio: 'Sin números de serie.' }) + '<div id="q3_hist"></div>' + nota('Estados AVLB / ESTO / EDEL simulados: indican si la serie está sin stock, en almacén o entregada/dada de baja.', 'info');
    $$('#q3_res tr.clic').forEach((tr) => tr.addEventListener('click', () => { const x = filas[tr.dataset.i]; $('#q3_hist').innerHTML = grupo(`Historial ${x.serie}`, tabla([['fecha', 'Fecha'], ['evento', 'Evento'], ['estado', 'Estado']], x.historial)); }));
  };
  on('q3_go', go);
  go();
}

// ====================================================================== ME51N / ME53N / ME54N
function renderME51N(el) {
  const s = S();
  el.innerHTML = grupo('Cabecera', F.sel('Clase de documento', 'r_clase', [['SOLP', 'SOLP – Solicitud de pedido de stock (según versión)']], 'SOLP', { req: true })) +
    grupo('Posición 10', [F.txt('Material', 'r_mat', 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.txt('Cantidad', 'r_q', '10', { req: true }), F.ro('UM', 'PI'), F.txt('Fecha de entrega', 'r_fe', M.fechaMas(14), { type: 'date', req: true }), F.txt('Centro', 'r_ce', 'CT01', { list: 'dl-centro', req: true }), F.txt('Almacén', 'r_al', 'A001', { list: 'dl-almacen' })].join('')) +
    tabs('me51t', [
      ['val', 'Valoración', `<div class="grid">${F.txt(`Precio de valoración (${s.org.moneda} por PI)`, 'r_pr', '', { ph: 'vacío = sin precio' })}${F.ro('Valor total', '')}</div><button class="btn sm" id="r_prop">Proponer precio del maestro</button>`],
      ['org', 'Organización / Compras', `<div class="grid">${F.txt('Organización de compras', 'r_oc', 'ORG-TST', { req: true })}${F.txt('Grupo de compras', 'r_gc', 'G01', { req: true })}</div>`],
    ]) + nota(`Precio vacío → ${s.config.modoE2E009 === 'estricto' ? 'modo ESTRICTO: bloquea' : 'modo ESTÁNDAR: advierte y permite grabar tras confirmar'} (E2E-009, configurable).`) +
    botones([['r_ver', '✔ Verificar'], ['r_gr', '💾 Grabar', 'pri']]);
  activarTabs(el);
  const total = () => { const v = Number(val('r_pr').replace(/\./g, '').replace(',', '.')) * Number(val('r_q').replace(',', '.')); $$('.ro', el)[1].textContent = Number.isFinite(v) && v > 0 ? `${M.fmt(v)} ${s.org.moneda}` : '—'; };
  ['r_pr', 'r_q'].forEach((i) => on(i, total, 'input'));
  on('r_prop', () => { const m = M.material(S(), val('r_mat')); const p = m?.vistas?.contabilidad?.precioEstandar; if (p) { $('#r_pr').value = M.fmt(p); total(); } else estado([{ tipo: 'W', texto: 'El material no tiene precio de valoración en el maestro.' }]); });
  const datos = () => ({ clase: val('r_clase'), item: { material: val('r_mat'), cantidad: val('r_q'), fechaEntrega: val('r_fe'), centro: val('r_ce'), almacen: val('r_al'), precio: val('r_pr'), orgCompras: val('r_oc'), grupoCompras: val('r_gc') } });
  on('r_ver', () => ejecutar('ME51N', 'Verificar', (o) => M.me51nCrear(S(), datos(), { ...o, soloVerificar: true }), 'ME51N:Grabar'));
  on('r_gr', () => ejecutar('ME51N', 'Grabar', (o) => M.me51nCrear(S(), datos(), o)));
}
function vistaSolPed(sp) {
  return kv([['SolPed', sp.numero], ['Clase', sp.clase], ['Creada', sp.creado], ['Estrategia', sp.liberacion.estrategia], ['Indicador de liberación', sp.liberacion.indicador === '3' ? '3 – Liberación completa' : 'X – Pendiente de liberación']]) +
    tabla([['pos', 'Pos.'], ['material', 'Material'], ['cantidad', 'Cantidad', M.fmtQ], ['um', 'UM'], ['fechaEntrega', 'Entrega'], ['centro', 'Centro'], ['almacen', 'Almacén'], ['precio', 'Precio', (v) => M.fmt(v)], ['valor', 'Valor', (v) => M.fmt(v)], ['orgCompras', 'Org.'], ['grupoCompras', 'Grupo'], ['contrato', 'Contrato']], sp.items);
}
function renderME53N(el) {
  el.innerHTML = grupo('Solicitud de pedido', F.txt('Número', 'v_sp', ultimo('SolPed'), { list: 'dl-solped' })) + botones([['v_go', '▶ Visualizar', 'pri']]) + '<div id="v_res"></div>';
  on('v_go', () => { const sp = S().docs.solped[val('v_sp')]; estado(sp ? [] : [{ tipo: 'E', texto: `La solicitud de pedido ${val('v_sp')} no existe.` }]); $('#v_res').innerHTML = sp ? vistaSolPed(sp) : ''; });
}
function renderME54N(el) {
  el.innerHTML = grupo('Liberar solicitud de pedido', F.txt('Número de SolPed', 'l_sp', ultimo('SolPed'), { list: 'dl-solped', req: true })) + botones([['l_go', '▶ Continuar', 'pri']]) + '<div id="l_res"></div>';
  on('l_go', () => {
    const sp = S().docs.solped[val('l_sp')];
    if (!sp) { estado([{ tipo: 'E', texto: `La solicitud de pedido ${val('l_sp') || '(vacía)'} no existe.` }]); $('#l_res').innerHTML = ''; return; }
    estado([{ tipo: 'I', texto: `Estrategia de liberación visible: ${sp.liberacion.estrategia}.` }]);
    $('#l_res').innerHTML = vistaSolPed(sp) + grupo('Pestaña Estrategia de liberación', Object.entries(sp.liberacion.codigos).map(([k, v]) => `<div class="fld fld-chk"><label><input type="checkbox" class="cod" value="${k}"${v ? ' checked disabled' : ''}> Código ${k} ${v ? '(liberado)' : '(pendiente)'}</label></div>`).join('')) + botones([['l_gr', '💾 Grabar liberación', 'pri']]);
    on('l_gr', () => { const cods = $$('.cod', el).filter((c) => c.checked && !c.disabled).map((c) => c.value); const r = ejecutar('ME54N', 'Grabar', (o) => M.me54nLiberar(S(), sp.numero, cods, o)); if (r.ok) $('#l_go').click(), estado(r.mensajes); });
  });
  if (val('l_sp')) $('#l_go').click();
}

// ====================================================================== ME31K / ME33K
const me31k = { posiciones: [], ref: '' };
function renderME31K(el) {
  me31k.posiciones = []; me31k.ref = '';
  el.innerHTML = grupo('Acceso / cabecera', [F.txt('Proveedor', 'k_prov', 'PRV-TST-1001', { list: 'dl-prov', req: true }), F.sel('Clase de contrato', 'k_clase', [['CPRO', 'CPRO – Contrato marco de stock (según versión)']], 'CPRO'), F.txt('Organización de compras', 'k_oc', 'ORG-TST', { req: true }), F.txt('Grupo de compras', 'k_gc', 'G01', { req: true }), F.txt('Inicio de validez', 'k_vd', M.hoy(), { type: 'date' }), F.txt('Fin de validez', 'k_vh', M.fechaMas(365), { type: 'date', req: true })].join('')) +
    grupo('Referencia a solicitud de pedido', [F.txt('Número de SolPed', 'k_sp', ultimo('SolPed'), { list: 'dl-solped' })].join('') + '<div class="fld"><label>&nbsp;</label><button class="btn" id="k_ref">Referencia a SolPed ▶</button></div>') +
    '<div id="k_sel"></div><div id="k_pos"></div>' + nota(`SolPed sin liberar → ${S().config.modoE2E012 === 'estricto' ? 'modo ESTRICTO: impide la referencia' : 'modo ESTÁNDAR: advierte (pulse otra vez para continuar)'} (E2E-012, configurable).`) +
    botones([['k_gr', '💾 Grabar contrato', 'pri']]);
  on('k_ref', () => {
    const r = ejecutar('ME31K', 'Referencia a SolPed', (o) => M.me31kReferencia(S(), val('k_sp'), o));
    if (!r.ok) { $('#k_sel').innerHTML = ''; return; }
    const pos = r.datos.posiciones;
    me31k.ref = r.datos.solped;
    $('#k_sel').innerHTML = grupo('Lista de selección', tabla([['sel', '✓', (v, x) => `<input type="checkbox" class="k_ck" value="${x.pos}" checked>`], ['pos', 'Pos.'], ['material', 'Material'], ['cantidad', 'Cantidad', M.fmtQ], ['centro', 'Centro'], ['precio', 'Precio valoración', (v) => M.fmt(v)]], pos) + '<button class="btn" id="k_tr">Transferir posiciones ⇩</button>');
    on('k_tr', () => {
      me31k.posiciones = pos.filter((p) => $$('.k_ck').some((c) => c.checked && Number(c.value) === p.pos));
      $('#k_pos').innerHTML = grupo('Posiciones del contrato (detalle)', me31k.posiciones.map((p, i) => `<div class="grid">${F.ro('Pos.', (i + 1) * 10)}${F.ro('Material', p.material)}${F.txt('Cantidad prevista', `k_q${i}`, M.fmtQ(p.cantidad))}${F.txt('Precio neto', `k_p${i}`, '', { req: true, ph: '1000,00' })}${F.sel('Condición de precio (según versión)', `k_c${i}`, [['PB00', 'PB00 – Precio bruto'], ['PPR0', 'PPR0 – Precio']], 'PB00')}${F.ro('Centro / almacén', `${p.centro} / ${p.almacen}`)}</div>`).join(''));
      estado([{ tipo: 'S', texto: `${me31k.posiciones.length} posición(es) incorporada(s) al contrato.` }]);
    });
  });
  on('k_gr', () => ejecutar('ME31K', 'Grabar', (o) => M.me31kCrear(S(), {
    clase: val('k_clase'), proveedor: val('k_prov'), orgCompras: val('k_oc'), grupoCompras: val('k_gc'), validoDesde: val('k_vd'), validoHasta: val('k_vh'), refSolPed: me31k.ref,
    items: me31k.posiciones.map((p, i) => ({ posSolPed: p.pos, material: p.material, cantidadPrevista: val(`k_q${i}`), precioNeto: val(`k_p${i}`), condicion: val(`k_c${i}`), centro: p.centro, almacen: p.almacen })),
  }, o)));
}
function renderME33K(el) {
  el.innerHTML = grupo('Contrato', F.txt('Número', 'c_n', ultimo('Contrato'), { list: 'dl-contrato' })) + botones([['c_go', '▶ Visualizar', 'pri']]) + '<div id="c_res"></div>';
  on('c_go', () => {
    const c = S().docs.contratos[val('c_n')];
    estado(c ? [] : [{ tipo: 'E', texto: `El contrato ${val('c_n')} no existe.` }]);
    $('#c_res').innerHTML = c ? kv([['Contrato', c.numero], ['Clase', c.clase], ['Proveedor', c.proveedor], ['Org. compras', c.orgCompras], ['Grupo', c.grupoCompras], ['Validez', `${c.validoDesde} → ${c.validoHasta}`], ['Ref. SolPed', c.refSolPed]]) + tabla([['pos', 'Pos.'], ['material', 'Material'], ['cantidadPrevista', 'Cant. prevista', M.fmtQ], ['precioNeto', 'Precio neto', (v) => M.fmt(v)], ['condicion', 'Condición'], ['pedido', 'Cant. pedida', M.fmtQ], ['solped', 'SolPed']], c.items) : '';
  });
}

// ====================================================================== ME21N / ME23N / ME29N
function renderME21N(el) {
  el.innerHTML = grupo('Cabecera', [F.sel('Clase de pedido', 'p_clase', [['Pedido general', 'Pedido general']], 'Pedido general'), F.txt('Contrato (Tomar)', 'p_ct', ultimo('Contrato'), { list: 'dl-contrato' })].join('') + '<div class="fld"><label>&nbsp;</label><button class="btn" id="p_tomar">⇩ Tomar desde el contrato</button></div>') + '<div id="p_det"></div>';
  on('p_tomar', () => {
    const r = ejecutar('ME21N', 'Tomar desde contrato', () => M.me21nPropuesta(S(), val('p_ct')));
    if (!r.ok) return;
    const d = r.datos, it = d.items[0];
    $('#p_det').innerHTML = grupo('Datos heredados en la cabecera', [F.txt('Proveedor', 'p_prov', d.proveedor, { list: 'dl-prov' }), F.ro('Organización de compras', d.orgCompras), F.ro('Grupo de compras', d.grupoCompras), F.ro('Contrato', d.contrato)].join('')) +
      grupo('Posición 10', [F.ro('Material', it.material), F.txt('Cantidad', 'p_q', M.fmtQ(it.cantidad), { req: true }), F.txt('Precio neto', 'p_pr', M.fmt(it.precio), { req: true }), F.txt('Fecha de entrega', 'p_fe', it.fechaEntrega, { type: 'date' }), F.txt('Centro', 'p_ce', it.centro, { list: 'dl-centro' }), F.txt('Almacén', 'p_al', it.almacen, { list: 'dl-almacen' })].join('')) +
      (S().config.pedidoConLiberacion ? nota('El pedido requiere liberación con ME29N (estrategia de pedido activa, configurable).') : '') +
      botones([['p_ver', '✔ Verificar'], ['p_gr', '💾 Grabar', 'pri']]);
    const datos = () => ({ contrato: d.contrato, proveedor: val('p_prov'), orgCompras: d.orgCompras, grupoCompras: d.grupoCompras, items: [{ posContrato: it.posContrato, material: it.material, cantidad: val('p_q'), precio: val('p_pr'), fechaEntrega: val('p_fe'), centro: val('p_ce'), almacen: val('p_al') }] });
    on('p_ver', () => ejecutar('ME21N', 'Verificar', (o) => M.me21nCrear(S(), datos(), { ...o, soloVerificar: true }), 'ME21N:Grabar'));
    on('p_gr', () => ejecutar('ME21N', 'Grabar', (o) => M.me21nCrear(S(), datos(), o)));
  });
}
function vistaPedido(po) {
  const docs = M.mb51(S(), {}).filter((x) => x.pedido === po.numero);
  return kv([['Pedido', po.numero], ['Clase', po.clase], ['Proveedor', po.proveedor], ['Contrato', po.contrato], ['Estado', po.estado], ['Requiere liberación', po.requiereLiberacion ? 'Sí' : 'No (sin estrategia)']]) +
    tabla([['pos', 'Pos.'], ['material', 'Material'], ['cantidad', 'Cantidad', M.fmtQ], ['precio', 'Precio', (v) => M.fmt(v)], ['centro', 'Centro'], ['almacen', 'Almacén'], ['fechaEntrega', 'Entrega'], ['recibido', 'Recibido', M.fmtQ], ['enEntrega', 'En entrega entrante', M.fmtQ]], po.items) +
    grupo('Historial de pedido', tabla([['documento', 'Doc. material'], ['mov', 'Mov.'], ['cantidad', 'Cantidad', M.fmtQ], ['fecha', 'Fecha'], ['anuladoPor', 'Anulado por']], docs, { vacio: 'Sin movimientos.' }));
}
function renderME23N(el) {
  el.innerHTML = grupo('Pedido', F.txt('Número', 'v_po', ultimo('Pedido'), { list: 'dl-pedido' })) + botones([['v_go', '▶ Visualizar', 'pri']]) + '<div id="v_res"></div>';
  on('v_go', () => { const po = S().docs.pedidos[val('v_po')]; estado(po ? [] : [{ tipo: 'E', texto: `El pedido ${val('v_po')} no existe.` }]); $('#v_res').innerHTML = po ? vistaPedido(po) : ''; });
  if (val('v_po')) $('#v_go').click();
}
function renderME29N(el) {
  el.innerHTML = grupo('Liberar pedido', F.txt('Pedido general', 'z_po', ultimo('Pedido'), { list: 'dl-pedido', req: true })) + botones([['z_go', '▶ Continuar', 'pri']]) + '<div id="z_res"></div>';
  on('z_go', () => {
    const po = S().docs.pedidos[val('z_po')];
    if (!po) { estado([{ tipo: 'E', texto: `El pedido ${val('z_po') || '(vacío)'} no existe.` }]); $('#z_res').innerHTML = ''; return; }
    estado([{ tipo: 'I', texto: `Estado del pedido ${po.numero}: ${po.estado}.` }]);
    let marcado = false;
    $('#z_res').innerHTML = vistaPedido(po) + botones([['z_lib', '🔓 Liberar'], ['z_gr', '💾 Grabar', 'pri']]);
    on('z_lib', () => {
      if (!po.requiereLiberacion) return estado([{ tipo: 'I', texto: `El pedido ${po.numero} no está sujeto a estrategia de liberación: estado Activo.` }]);
      if (po.liberado) return estado([{ tipo: 'E', texto: `El pedido ${po.numero} ya está liberado.` }]);
      marcado = true;
      estado([{ tipo: 'I', texto: 'Liberación marcada. Pulse Grabar para guardarla.' }]);
    });
    on('z_gr', () => {
      if (!marcado && po.requiereLiberacion && !po.liberado) return estado([{ tipo: 'W', texto: 'No hay cambios: pulse Liberar antes de Grabar.' }]);
      const r = ejecutar('ME29N', 'Grabar', (o) => M.me29nLiberar(S(), po.numero, o));
      if (r.ok) { $('#z_go').click(); estado(r.mensajes); }
    });
  });
  if (val('z_po')) $('#z_go').click();
}

export const PANTALLAS_MM = {
  MM01: { titulo: 'Crear material', render: (el) => { mm01.fase = 'inicial'; renderMM01(el); } },
  MM02: { titulo: 'Modificar material', render: renderMM02 },
  MM03: { titulo: 'Visualizar material', render: renderMM03 },
  MSC1N: { titulo: 'Crear lote', render: renderMSC1N },
  MSC2N: { titulo: 'Modificar lote', render: renderMSC2N },
  IQ01: { titulo: 'Crear números de serie', render: renderIQ01 },
  IQ03: { titulo: 'Visualizar números de serie', render: renderIQ03 },
  ME51N: { titulo: 'Crear solicitud de pedido', render: renderME51N },
  ME53N: { titulo: 'Visualizar solicitud de pedido', render: renderME53N },
  ME54N: { titulo: 'Liberar solicitud de pedido', render: renderME54N },
  ME31K: { titulo: 'Crear contrato marco (pedido abierto)', render: renderME31K },
  ME33K: { titulo: 'Visualizar contrato', render: renderME33K },
  ME21N: { titulo: 'Crear pedido de compras', render: renderME21N },
  ME23N: { titulo: 'Visualizar pedido de compras', render: renderME23N },
  ME29N: { titulo: 'Liberar pedido de compras', render: renderME29N },
};
export { kv, refrescarListas, abrir };
