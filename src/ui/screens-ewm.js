// Pantallas de entregas y EWM: VL31N, VL01N, VL02N, /SCWM/PRDI, /SCWM/MON, /SCWM/PRDO
import * as M from '../engine/engine.js';
import { S, $, $$, esc, val, F, grupo, botones, nota, tabla, on, ejecutar, estado, ultimo, seriesTxt, abrir } from './core.js';
import { kv } from './screens-mm.js';

const pill = (t, tipo) => `<span class="pill p-${tipo}">${esc(t)}</span>`;
const estPill = (v) => pill(v, /Concluid|Confirmad/.test(v) ? 'S' : /No inici/.test(v) ? 'I' : 'W');
const colsEntIn = [['numero', 'Entrega'], ['pedido', 'Pedido'], ['idExterno', 'Id. externo'], ['material', 'Material'], ['cantidad', 'Cantidad', M.fmtQ], ['lote', 'Lote'], ['series', 'Series', (v) => esc(v.join(', '))], ['almacenEWM', 'Nº almacén'], ['estado', 'Estado'], ['estadoEM', 'Entrada de mercancías', estPill], ['ubicada', 'Ubicada', (v) => (v ? '☑' : '☐')], ['docMaterial', 'Doc. material']];
const colsEntOut = [['numero', 'Entrega'], ['material', 'Material'], ['cantidad', 'Cantidad', M.fmtQ], ['pickeado', 'Pickeado', M.fmtQ], ['almacenEWM', 'Nº almacén'], ['estadoPicking', 'Picking', estPill], ['estadoSM', 'Salida de mercancías', estPill], ['docMaterial', 'Doc. material'], ['destinatario', 'Destinatario']];
const colsTareas = [['numero', 'Tarea'], ['tipo', 'Tipo'], ['material', 'Material'], ['lote', 'Lote'], ['cantidad', 'Cantidad', M.fmtQ], ['series', 'Series', (v) => esc(v.join(', '))], ['ubicOrigen', 'Ubic. origen'], ['ubicDestino', 'Ubic. destino'], ['ubicDestinoReal', 'Ubic. confirmada'], ['estado', 'Estado', estPill], ['entregaEntrante', 'Entrega entr.'], ['entregaSalida', 'Entrega sal.']];

// ====================================================================== VL31N
function renderVL31N(el) {
  el.innerHTML = grupo('Crear entrega entrante', [F.txt('Pedido', 'n_po', ultimo('Pedido'), { list: 'dl-pedido', req: true }), F.txt('Fecha de entrega', 'n_fe', M.fechaMas(2), { type: 'date', req: true }), F.txt('Identificador externo', 'n_id', 'EXT-TST-0001', { req: true })].join('')) + botones([['n_go', '▶ Continuar (resumen de la entrega)', 'pri']]) + '<div id="n_res"></div>';
  on('n_go', () => {
    const po = S().docs.pedidos[val('n_po')];
    if (!po) { estado([{ tipo: 'E', texto: `El pedido ${val('n_po') || '(vacío)'} no existe.` }]); $('#n_res').innerHTML = ''; return; }
    const pi = po.items[0];
    const mat = M.material(S(), pi.material);
    const loteProp = mat.gestionLotes ? (Object.values(S().maestros.lotes).find((l) => l.material === mat.material && !l.bloqueado)?.lote || '') : '';
    estado([{ tipo: 'I', texto: `Resumen de la entrega: pedido ${po.numero}, proveedor ${po.proveedor}.` }]);
    $('#n_res').innerHTML = grupo('Posición', [F.ro('Material', `${pi.material} – ${mat.descripcion}`), F.ro('Pendiente de entrega', M.fmtQ(pi.cantidad - pi.recibido - (pi.enEntrega || 0))), F.txt('Cantidad de entrega', 'n_q', '1', { req: true }), F.txt('Lote', 'n_lote', loteProp, { list: 'dl-lote', hint: mat.gestionLotes ? 'Propuesto por el simulador (lote no bloqueado)' : 'Material sin lote' }), F.ro('Destino', 'Centro CT03 / nº de almacén EWM EW03')].join('')) +
      grupo('Números de serie', F.area('Series (una por línea)', 'n_ser', '', { rows: 3, ph: 'SN-TST-0002' })) +
      nota('La entrega entrante se dirige al centro CT03 / nº de almacén EWM EW03 aunque el pedido sea de CT01. En un sistema real, la posición de pedido debería ser de un centro gestionado por EWM.') +
      botones([['n_gr', '💾 Grabar', 'pri']]);
    on('n_gr', () => ejecutar('VL31N', 'Grabar', (o) => M.vl31nCrear(S(), { pedido: po.numero, fechaEntrega: val('n_fe'), idExterno: val('n_id'), item: { posPedido: pi.pos, cantidad: val('n_q'), lote: val('n_lote'), series: seriesTxt(val('n_ser')) } }, o)));
  });
}

// ====================================================================== VL01N / VL02N
function renderVL01N(el) {
  el.innerHTML = grupo('Crear entrega de salida', [F.txt('Centro', 'o_ce', 'CT03', { list: 'dl-centro' }), F.txt('Almacén (EWM)', 'o_al', 'EW03', { list: 'dl-almacen' }), F.txt('Material', 'o_mat', 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.txt('Cantidad', 'o_q', '1', { req: true }), F.txt('Fecha de salida de mercancías', 'o_fe', M.hoy(), { type: 'date', req: true }), F.ro('Destinatario', 'Salida interna de prueba (el Excel no define cliente)')].join('')) +
    nota('Entrega de salida simplificada desde CT03/EW03 ("o equivalente" según el Excel). No se valida disponibilidad al crear la entrega: el control de stock ocurre en el picking EWM.') + botones([['o_gr', '💾 Grabar', 'pri']]);
  on('o_gr', () => ejecutar('VL01N', 'Grabar', (o) => M.vl01nCrear(S(), { centro: val('o_ce'), almacen: val('o_al'), material: val('o_mat'), cantidad: val('o_q'), fecha: val('o_fe') }, o)));
}
function renderVL02N(el) {
  el.innerHTML = grupo('Modificar entrega de salida', F.txt('Entrega de salida', 'q_n', ultimo('Entrega de salida'), { list: 'dl-entout', req: true })) + botones([['q_go', '▶ Continuar', 'pri']]) + '<div id="q_res"></div>';
  on('q_go', () => {
    const es = S().docs.entregasSalida[val('q_n')];
    if (!es) { estado([{ tipo: 'E', texto: `La entrega ${val('q_n') || '(vacía)'} no existe.` }]); $('#q_res').innerHTML = ''; return; }
    $('#q_res').innerHTML = tabla(colsEntOut, [es]) + botones([['q_sm', '🚚 Contabilizar salida de mercancías', 'pri']]);
    on('q_sm', () => { const r = ejecutar('VL02N', 'Contabilizar SM', (o) => M.prdoContabilizarSalida(S(), es.numero, { ...o, tcode: 'VL02N' })); if (r.ok) { $('#q_go').click(); estado(r.mensajes); } });
  });
  if (val('q_n')) $('#q_go').click();
}

// ====================================================================== /SCWM/PRDI
function renderPRDI(el) {
  el.innerHTML = grupo('Buscar entregas entrantes', [F.ro('Número de almacén', 'EW03'), F.txt('Entrega (nº ERP)', 'pi_n', ultimo('Entrega entrante'), { list: 'dl-entin' })].join('')) + botones([['pi_go', '🔎 Buscar', 'pri']]) + '<div id="pi_res"></div>';
  const go = () => {
    const n = val('pi_n');
    const filas = Object.values(S().docs.entregasEntrantes).filter((e) => !n || e.numero === n);
    ejecutar('/SCWM/PRDI', 'Buscar entrega', () => ({ ok: true, mensajes: [filas.length ? { tipo: 'S', texto: `${filas.length} entrega(s) entrante(s) encontrada(s).` } : { tipo: 'W', texto: 'No se encontraron entregas entrantes.' }], docs: [] }));
    $('#pi_res').innerHTML = tabla(colsEntIn, filas, { vacio: 'Sin entregas entrantes en EW03.' }) + (filas.length === 1 ? botones([['pi_em', '📥 Entrada de mercancías', 'pri'], ['pi_mon', '➡ Ir al monitor (crear tarea)']]) : '');
    on('pi_em', () => { const r = ejecutar('/SCWM/PRDI', 'Entrada de mercancías', (o) => M.prdiEntrada(S(), filas[0].numero, o)); if (r.ok) { const m = r.mensajes; go(); estado(m); } });
    on('pi_mon', () => abrir('/SCWM/MON', { nodo: 'crear', entrega: filas[0].numero }));
  };
  on('pi_go', go);
  if (val('pi_n')) go();
}

// ====================================================================== /SCWM/MON
const NODOS = [['stock', 'Stock y ubicaciones'], ['tareas', 'Tareas de almacén'], ['crear', 'Crear tarea de almacén'], ['entin', 'Entregas entrantes'], ['entout', 'Entregas de salida'], ['ubic', 'Ubicaciones']];
function renderMON(el, p) {
  const nodo = p.nodo || 'stock';
  el.innerHTML = `<div class="mon"><div class="mon-tree"><div class="mon-wh">Nº de almacén <b>EW03</b> (CT03)</div>${NODOS.map(([k, t]) => `<button class="mon-n${k === nodo ? ' on' : ''}" data-n="${k}">${k === nodo ? '▾' : '▸'} ${esc(t)}</button>`).join('')}</div><div class="mon-body" id="mon_b"></div></div>`;
  $$('.mon-n', el).forEach((b) => b.addEventListener('click', () => renderMON(el, { nodo: b.dataset.n })));
  const b = $('#mon_b');
  const s = S();
  if (nodo === 'stock') {
    b.innerHTML = grupo('Stock físico disponible por ubicación', tabla([['ubicacion', 'Ubicación'], ['material', 'Material'], ['lote', 'Lote'], ['cantidad', 'Cantidad', M.fmtQ], ['series', 'Series', (v) => esc(v.join(', '))]], s.ewmStock, { vacio: 'Sin stock en el almacén EWM.' }));
    ejecutar('/SCWM/MON', 'Visualizar stock', () => ({ ok: true, mensajes: [{ tipo: 'S', texto: `${s.ewmStock.length} cuanto(s) de stock en EW03: ${s.ewmStock.map((x) => `${x.ubicacion} ${M.fmtQ(x.cantidad)} ${x.material}`).join('; ') || 'ninguno'}.` }], docs: [] }));
  } else if (nodo === 'tareas') {
    const ts = Object.values(s.docs.tareasEWM).reverse();
    b.innerHTML = grupo('Tareas de almacén', tabla(colsTareas, ts, { vacio: 'Sin tareas.' })) +
      grupo('Confirmar tarea', [F.txt('Tarea', 'mt_n', ts.find((t) => t.estado === 'Abierta')?.numero || '', { list: 'dl-tarea', req: true }), F.txt('Ubicación de destino real (opcional)', 'mt_u', '', { list: 'dl-bin', hint: 'Vacío = la de la tarea. Para E2E-032 indique BIN-NOEXISTE.' })].join('')) + botones([['mt_ok', '✔ Confirmar tarea', 'pri']]);
    on('mt_ok', () => { const r = ejecutar('/SCWM/MON', 'Confirmar tarea', (o) => M.ewmConfirmarTarea(S(), val('mt_n'), { ubicDestinoReal: val('mt_u') }, o)); if (r.ok) { renderMON(el, { nodo: 'tareas' }); estado(r.mensajes); } });
  } else if (nodo === 'crear') {
    const abiertas = Object.values(s.docs.entregasEntrantes).filter((e) => !e.ubicada);
    b.innerHTML = grupo('Tarea de ubicación desde entrega entrante', [F.txt('Entrega entrante', 'mc_e', p.entrega || abiertas.at(-1)?.numero || '', { list: 'dl-entin' }), F.txt('Ubicación de destino', 'mc_d', 'BIN-TST-01', { list: 'dl-bin', req: true })].join('')) + botones([['mc_ok', '➕ Crear tarea', 'pri'], ['mc_okc', '➕ Crear y confirmar']]) +
      grupo('Tarea de reubicación (stock existente)', [F.txt('Material', 'mr_m', 'MAT-TST-0001', { list: 'dl-mat' }), F.txt('Ubicación de origen', 'mr_o', 'BIN-TST-01', { list: 'dl-bin' }), F.txt('Cantidad', 'mr_q', '1'), F.txt('Ubicación de destino', 'mr_d', '', { list: 'dl-bin' })].join('')) + botones([['mr_ok', '➕ Crear tarea de reubicación']]) +
      nota('ZONA-EM y ZONA-SM son zonas ficticias del sandbox (entrada y salida de mercancías).');
    const crear = (confirmar) => {
      const r = ejecutar('/SCWM/MON', 'Crear tarea de almacén', (o) => M.ewmCrearTarea(S(), { almacenEWM: 'EW03', entregaEntrante: val('mc_e'), ubicDestino: val('mc_d') }, o));
      if (r.ok && confirmar) ejecutar('/SCWM/MON', 'Confirmar tarea', (o) => M.ewmConfirmarTarea(S(), r.datos.numero, {}, o));
    };
    on('mc_ok', () => crear(false));
    on('mc_okc', () => crear(true));
    on('mr_ok', () => ejecutar('/SCWM/MON', 'Crear tarea de reubicación', (o) => M.ewmCrearTarea(S(), { almacenEWM: 'EW03', material: val('mr_m'), ubicOrigen: val('mr_o'), cantidad: val('mr_q'), ubicDestino: val('mr_d') }, o)));
  } else if (nodo === 'entin') {
    b.innerHTML = grupo('Entregas entrantes', tabla(colsEntIn, Object.values(s.docs.entregasEntrantes), { vacio: 'Sin entregas entrantes.' }));
  } else if (nodo === 'entout') {
    b.innerHTML = grupo('Entregas de salida', tabla(colsEntOut, Object.values(s.docs.entregasSalida), { vacio: 'Sin entregas de salida.' }));
  } else {
    b.innerHTML = grupo('Ubicaciones de EW03', tabla([['k', 'Ubicación'], ['t', 'Descripción']], Object.entries(s.maestros.ewm.EW03.ubicaciones).map(([k, t]) => ({ k, t }))) + nota('BIN-NOEXISTE no está creada a propósito (Precondición 9).', 'info'));
  }
}

// ====================================================================== /SCWM/PRDO
function renderPRDO(el) {
  el.innerHTML = grupo('Buscar entregas de salida', [F.ro('Número de almacén', 'EW03'), F.txt('Entrega (nº ERP)', 'po_n', ultimo('Entrega de salida'), { list: 'dl-entout' })].join('')) + botones([['po_go', '🔎 Buscar', 'pri']]) + '<div id="po_res"></div>';
  const go = () => {
    const es = S().docs.entregasSalida[val('po_n')];
    if (!es) { estado([{ tipo: 'E', texto: `La entrega de salida ${val('po_n') || '(vacía)'} no existe en EWM.` }]); $('#po_res').innerHTML = ''; return; }
    const ts = Object.values(S().docs.tareasEWM).filter((t) => t.entregaSalida === es.numero);
    $('#po_res').innerHTML = tabla(colsEntOut, [es]) +
      grupo('Picking', [F.txt('Cantidad de picking', 'po_q', M.fmtQ(Math.max(es.cantidad - es.pickeado, 0)), { req: true }), F.txt('Ubicación de origen (opcional)', 'po_u', '', { list: 'dl-bin', hint: 'Vacío = propuesta automática' })].join('')) +
      botones([['po_pk', '➕ Crear tarea de picking', 'pri'], ['po_cf', '✔ Confirmar picking'], ['po_sm', '🚚 Contabilizar salida de mercancías']]) +
      grupo('Tareas de la entrega', tabla(colsTareas, ts, { vacio: 'Sin tareas de picking.' }));
    on('po_pk', () => { const r = ejecutar('/SCWM/PRDO', 'Crear tarea de picking', (o) => M.prdoCrearPicking(S(), es.numero, { cantidad: val('po_q'), ubicOrigen: val('po_u') }, o)); if (r.ok) { const m = r.mensajes; go(); estado(m); } });
    on('po_cf', () => {
      const abiertas = ts.filter((t) => t.estado === 'Abierta');
      if (!abiertas.length) return estado([{ tipo: 'E', texto: 'No hay tareas de picking abiertas para la entrega.' }]);
      let ult;
      for (const t of abiertas) ult = ejecutar('/SCWM/PRDO', 'Confirmar picking', (o) => M.ewmConfirmarTarea(S(), t.numero, {}, o));
      if (ult.ok) { const m = ult.mensajes; go(); estado(m); }
    });
    on('po_sm', () => { const r = ejecutar('/SCWM/PRDO', 'Contabilizar SM', (o) => M.prdoContabilizarSalida(S(), es.numero, o)); if (r.ok) { const m = r.mensajes; go(); estado(m); } });
  };
  on('po_go', go);
  if (val('po_n')) go();
}

export const PANTALLAS_EWM = {
  VL31N: { titulo: 'Crear entrega entrante', render: renderVL31N },
  VL01N: { titulo: 'Crear entrega de salida', render: renderVL01N },
  VL02N: { titulo: 'Modificar entrega de salida', render: renderVL02N },
  '/SCWM/PRDI': { titulo: 'Actualizar entregas entrantes (EWM)', render: renderPRDI },
  '/SCWM/MON': { titulo: 'Monitor de almacén (EWM)', render: renderMON },
  '/SCWM/PRDO': { titulo: 'Actualizar entregas salientes (EWM)', render: renderPRDO },
};
export { kv };
