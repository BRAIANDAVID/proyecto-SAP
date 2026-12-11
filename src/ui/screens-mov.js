// Pantallas de movimientos de mercancías, stock, reservas, inventario y SE16N
import * as M from '../engine/engine.js';
import { S, $, $$, esc, val, F, grupo, botones, nota, tabla, tabs, activarTabs, on, ejecutar, estado, ultimo, seriesTxt } from './core.js';
import { kv } from './screens-mm.js';

const movTxt = (m) => `${m} – ${M.MOV_TXT[m] || ''}`;
const SALIDAS = ['122', '201', '551', '541', '301'];

// Ayuda de series: propone números según el tipo de movimiento
function proponerSeriesPara(mov, d) {
  const s = S();
  const q = Number(String(d.cantidad).replace(',', '.')) || 0;
  if (!M.material(s, d.material)) return { error: `Indique un material válido (${d.material || 'vacío'}).` };
  if (!M.esSerializado(s, d.material)) return { error: `El material ${M.up(d.material)} no tiene perfil de número de serie.` };
  if (!(q > 0)) return { error: 'Indique primero la cantidad.' };
  if (['101', '701'].includes(mov)) return { series: M.proponerSeries(s, d.material, q) };
  const loc = mov === '542' ? { centro: M.up(d.centro), especial: 'O', proveedor: M.up(d.proveedor) } : { centro: M.up(d.centro), almacen: M.up(d.almacen), especial: '', lote: M.up(d.lote) };
  const disp = M.seriesEn(s, d.material, loc).map((x) => x.serie);
  if (disp.length < q) return { error: `Solo hay ${disp.length} número(s) de serie en origen.`, series: disp };
  return { series: disp.slice(0, q) };
}

// ====================================================================== MIGO
const migo = { accion: 'A01', mov: '101', pedido: '', ceco: '', proveedor: '', item: { cantidad: '', series: '' }, po: null };
const REF = { A01: { 101: 'R01', 542: 'R10' }, A02: { 122: 'R01' }, A07: { 201: 'R10', 551: 'R10', 541: 'R10' }, A08: { 301: 'R10' } };
function leerMIGO() {
  const g = (id) => (document.getElementById(id) ? val(id) : undefined);
  const it = migo.item;
  for (const [k, id] of [['material', 'g_mat'], ['cantidad', 'g_q'], ['centro', 'g_ce'], ['almacen', 'g_al'], ['lote', 'g_lote'], ['series', 'g_ser'], ['centroDest', 'g_ced'], ['almacenDest', 'g_ald']]) { const v = g(id); if (v !== undefined) it[k] = v; }
  for (const [k, id] of [['pedido', 'g_po'], ['ceco', 'g_ceco'], ['proveedor', 'g_prov']]) { const v = g(id); if (v !== undefined) migo[k] = v; }
}
function renderMIGO(el) {
  const s = S();
  const acc = M.MIGO_ACCIONES[migo.accion];
  if (!acc.movs.includes(migo.mov)) migo.mov = acc.movs[0];
  const ref = REF[migo.accion][migo.mov];
  const it = migo.item;
  const conPO = ref === 'R01';
  const mat = M.material(s, it.material);
  const pi = migo.po?.items?.[0];
  el.innerHTML = `<div class="migo-h grid">
      ${F.sel('Acción', 'g_acc', Object.entries(M.MIGO_ACCIONES).map(([k, a]) => [k, `${k} ${a.txt}`]), migo.accion)}
      ${F.sel('Referencia', 'g_ref', [[ref, ref === 'R01' ? 'R01 Pedido' : 'R10 Otros']], ref)}
      ${conPO ? F.txt('Pedido', 'g_po', migo.pedido || ultimo('Pedido'), { list: 'dl-pedido' }) : '<div></div>'}
      ${F.sel('Clase de movimiento', 'g_mov', acc.movs.map((m) => [m, movTxt(m)]), migo.mov)}
    </div>` + (conPO ? botones([['g_ej', '▶ Ejecutar (recuperar pedido)', 'pri']]) : '') +
    tabs('migot', [
      ['mat', 'Material', `<div class="grid">${F.txt('Material', 'g_mat', it.material || '', { list: 'dl-mat', ro: conPO })}${F.ro('Descripción', mat?.descripcion || '')}${F.ro('Controles', mat ? `${mat.perfilSerie ? 'Serie ' + mat.perfilSerie : 'Sin serie'} · ${mat.gestionLotes ? 'Con lote' : 'Sin lote'}` : '')}</div>`],
      ['can', 'Cantidad', `<div class="grid">${F.txt('Cantidad en UME', 'g_q', it.cantidad, { req: true })}${F.ro('UM', mat?.umBase || '')}${pi ? F.ro('Cantidad pedida', M.fmtQ(pi.cantidad)) + F.ro('Ya recibido', M.fmtQ(pi.recibido)) + F.ro('En entrega entrante', M.fmtQ(pi.enEntrega || 0)) : ''}</div>`],
      ['don', 'Dónde', `<div class="grid">${F.ro('Clase de movimiento', movTxt(migo.mov))}${F.txt('Centro', 'g_ce', it.centro || 'CT01', { list: 'dl-centro', ro: conPO })}${F.txt('Almacén', 'g_al', it.almacen || 'A001', { list: 'dl-almacen' })}${F.ro('Tipo de stock', 'Libre utilización')}
        ${['201', '551'].includes(migo.mov) ? F.txt('Centro de coste', 'g_ceco', migo.ceco || 'CC-TST-01', { list: 'dl-ceco', req: true }) : ''}
        ${['541', '542'].includes(migo.mov) ? F.txt('Proveedor (subcontratación)', 'g_prov', migo.proveedor || 'PRV-TST-2002', { list: 'dl-prov', req: true }) : ''}
        ${migo.mov === '301' ? F.txt('Centro receptor', 'g_ced', it.centroDest || 'CT02', { list: 'dl-centro', req: true }) + F.txt('Almacén receptor', 'g_ald', it.almacenDest || 'A002', { list: 'dl-almacen', req: true }) : ''}</div>`],
      ['lot', 'Lote', `<div class="grid">${F.txt('Lote', 'g_lote', it.lote || '', { list: 'dl-lote', hint: mat?.gestionLotes ? 'Material sujeto a lotes' : 'Material sin gestión de lotes: dejar vacío' })}</div>${mat ? tabla([['lote', 'Lote'], ['bloqueado', 'Estado', (v) => (v ? '<span class="pill p-E">Bloqueado</span>' : '<span class="pill p-S">No restringido</span>')]], Object.values(s.maestros.lotes).filter((l) => l.material === mat.material), { vacio: 'Sin lotes para el material.' }) : ''}`],
      ['ser', 'Números de serie', `${F.area('Números de serie (uno por línea)', 'g_ser', it.series || '', { rows: 5 })}<button class="btn sm" id="g_prop">Proponer series</button>`],
    ]) + botones([['g_ver', '✔ Verificar'], ['g_cont', '💾 Contabilizar', 'pri'], ['g_new', '↺ Nuevo documento']]);
  activarTabs(el);
  on('g_acc', () => { leerMIGO(); migo.accion = val('g_acc'); migo.mov = M.MIGO_ACCIONES[migo.accion].movs[0]; migo.po = null; renderMIGO(el); }, 'change');
  on('g_mov', () => { leerMIGO(); migo.mov = val('g_mov'); renderMIGO(el); }, 'change');
  on('g_mat', () => { leerMIGO(); renderMIGO(el); }, 'change');
  on('g_ej', () => {
    leerMIGO();
    const r = ejecutar('MIGO', 'Ejecutar (pedido)', () => M.migoPedido(S(), migo.pedido));
    if (!r.datos) return;
    migo.po = r.datos;
    const p = r.datos.items[0];
    const abierta = Math.max(p.cantidad - p.recibido - (p.enEntrega || 0), 0);
    Object.assign(migo.item, { material: p.material, centro: p.centro, almacen: p.almacen, cantidad: migo.mov === '122' ? '1' : M.fmtQ(abierta || p.cantidad) });
    renderMIGO(el);
    estado(r.mensajes.concat([{ tipo: 'I', texto: 'Línea de pedido recuperada.' }]));
  });
  on('g_prop', () => {
    leerMIGO();
    const p = proponerSeriesPara(migo.mov, { ...migo.item, proveedor: migo.proveedor });
    if (p.series) { $('#g_ser').value = p.series.join('\n'); migo.item.series = $('#g_ser').value; }
    estado([p.error ? { tipo: 'W', texto: p.error } : { tipo: 'S', texto: `${p.series.length} número(s) de serie propuesto(s) (ayuda del simulador).` }]);
  });
  const datos = () => { leerMIGO(); return { accion: migo.accion, mov: migo.mov, pedido: migo.pedido, ceco: migo.ceco, proveedor: migo.proveedor, item: { ...migo.item, posPedido: 10, series: seriesTxt(migo.item.series) } }; };
  on('g_ver', () => ejecutar('MIGO', 'Verificar', (o) => M.migoContabilizar(S(), datos(), { ...o, soloVerificar: true }), 'MIGO:Contabilizar'));
  on('g_cont', () => {
    const r = ejecutar('MIGO', 'Contabilizar', (o) => M.migoContabilizar(S(), datos(), o));
    if (r.ok) { migo.item = { cantidad: '', series: '' }; migo.po = null; renderMIGO(el); estado(r.mensajes); }
  });
  on('g_new', () => { migo.item = { cantidad: '', series: '' }; migo.po = null; migo.pedido = ''; renderMIGO(el); estado([]); });
}

// ====================================================================== MB1B
function renderMB1B(el) {
  el.innerHTML = grupo('Cabecera', [F.sel('Clase de movimiento', 'b_mov', [['301', movTxt('301')]], '301'), F.txt('Reserva (opcional)', 'b_res', '', { list: 'dl-reserva' })].join('') + '<div class="fld"><label>&nbsp;</label><button class="btn" id="b_tres">⇩ Tomar datos de la reserva</button></div>') +
    grupo('Origen → destino', [F.txt('Centro emisor', 'b_ce', 'CT01', { list: 'dl-centro', req: true }), F.txt('Almacén emisor', 'b_al', 'A001', { list: 'dl-almacen', req: true }), F.txt('Centro receptor', 'b_ced', 'CT02', { list: 'dl-centro', req: true }), F.txt('Almacén receptor', 'b_ald', 'A002', { list: 'dl-almacen', req: true })].join('')) +
    grupo('Posición', [F.txt('Material', 'b_mat', 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.txt('Cantidad', 'b_q', '1', { req: true }), F.txt('Lote', 'b_lote', '', { list: 'dl-lote', hint: 'Vacío: se toma del nº de serie si es único' })].join('')) +
    grupo('Números de serie', F.area('Números de serie (uno por línea)', 'b_ser', '', { rows: 3 }) + '<div class="fld"><label>&nbsp;</label><button class="btn sm" id="b_prop">Proponer series en origen</button></div>') +
    botones([['b_ver', '✔ Verificar'], ['b_cont', '💾 Contabilizar', 'pri']]);
  on('b_tres', () => {
    const res = S().docs.reservas[val('b_res')];
    if (!res) return estado([{ tipo: 'E', texto: `La reserva ${val('b_res') || '(vacía)'} no existe.` }]);
    const it = res.items[0];
    Object.entries({ b_ce: res.centro, b_al: res.almacen, b_ced: res.centroReceptor, b_ald: res.almacenReceptor, b_mat: it.material, b_q: M.fmtQ(it.cantidad - it.retirada), b_lote: it.lote }).forEach(([k, v]) => { $(`#${k}`).value = v; });
    estado([{ tipo: 'S', texto: `Datos tomados de la reserva ${res.numero}.` }]);
  });
  on('b_prop', () => {
    const p = proponerSeriesPara('301', { material: val('b_mat'), cantidad: val('b_q'), centro: val('b_ce'), almacen: val('b_al'), lote: val('b_lote') });
    if (p.series) $('#b_ser').value = p.series.join('\n');
    estado([p.error ? { tipo: 'W', texto: p.error } : { tipo: 'S', texto: `${p.series.length} número(s) de serie propuesto(s).` }]);
  });
  const datos = () => ({ mov: '301', reserva: val('b_res'), posReserva: 1, item: { material: val('b_mat'), centro: val('b_ce'), almacen: val('b_al'), centroDest: val('b_ced'), almacenDest: val('b_ald'), cantidad: val('b_q'), lote: val('b_lote'), series: seriesTxt(val('b_ser')) } });
  on('b_ver', () => ejecutar('MB1B', 'Verificar', (o) => M.mb1bContabilizar(S(), datos(), { ...o, soloVerificar: true }), 'MB1B:Contabilizar'));
  on('b_cont', () => ejecutar('MB1B', 'Contabilizar', (o) => M.mb1bContabilizar(S(), datos(), o)));
}

// ====================================================================== MBST / MB51 / MB52 / MMBE
const colsDoc = [['documento', 'Doc. material'], ['pos', 'Pos.'], ['fecha', 'Fecha'], ['mov', 'Mov.'], ['txtMov', 'Texto mov.'], ['material', 'Material'], ['centro', 'Centro'], ['almacen', 'Almacén'], ['lote', 'Lote'], ['cantidad', 'Cantidad', (v, x) => `${['102', '122', '201', '551', '601', '702'].includes(x.mov) ? '-' : ''}${M.fmtQ(v)}`], ['series', 'Series', (v) => esc((v || []).join(', '))], ['centroDest', 'Centro rec.'], ['proveedor', 'Proveedor'], ['ceco', 'CeCo'], ['pedido', 'Pedido'], ['tcode', 'Transacción'], ['anuladoPor', 'Anulado por'], ['anulaA', 'Anula a']];
function renderMBST(el) {
  el.innerHTML = grupo('Anular documento de material', [F.txt('Documento de material', 's_doc', ultimo('Documento de material'), { list: 'dl-docmat', req: true }), F.txt('Ejercicio', 's_an', M.hoy().slice(0, 4))].join('')) + botones([['s_ver', '🔎 Mostrar documento'], ['s_cont', '💾 Contabilizar anulación', 'pri']]) + '<div id="s_res"></div>';
  const mostrar = () => { const f = M.mb51(S(), { documento: val('s_doc') }); $('#s_res').innerHTML = tabla(colsDoc, f, { vacio: 'Documento no encontrado.' }); };
  on('s_ver', mostrar);
  on('s_cont', () => { ejecutar('MBST', 'Contabilizar anulación', (o) => M.mbstAnular(S(), { numero: val('s_doc'), anio: val('s_an') }, o)); mostrar(); });
}
function renderMB51(el, p) {
  el.innerHTML = grupo('Selección', [F.txt('Material', 'l_mat', p.material || '', { list: 'dl-mat' }), F.txt('Centro', 'l_ce', '', { list: 'dl-centro' }), F.txt('Clase de movimiento', 'l_mov', ''), F.txt('Documento', 'l_doc', '', { list: 'dl-docmat' })].join('')) + botones([['l_go', '▶ Ejecutar', 'pri']]) + '<div id="l_res"></div>';
  const go = () => { const f = M.mb51(S(), { material: val('l_mat'), centro: val('l_ce'), mov: val('l_mov'), documento: val('l_doc') }); ejecutar('MB51', 'Listar', () => ({ ok: true, mensajes: [{ tipo: 'S', texto: `${f.length} posición(es) de documentos de material.` }], docs: [] })); $('#l_res').innerHTML = tabla(colsDoc, f, { vacio: 'Sin documentos de material.' }); };
  on('l_go', go);
  go();
}
function renderMB52(el) {
  el.innerHTML = grupo('Selección', [F.txt('Material', 'k_mat', '', { list: 'dl-mat' }), F.txt('Centro', 'k_ce', '', { list: 'dl-centro' })].join('')) + botones([['k_go', '▶ Ejecutar', 'pri']]) + '<div id="k_res"></div>';
  const go = () => { $('#k_res').innerHTML = tabla([['material', 'Material'], ['centro', 'Centro'], ['almacen', 'Almacén'], ['lote', 'Lote'], ['especial', 'Stock esp.', (v, x) => (v === 'O' ? `O · ${esc(x.proveedor)}` : '')], ['cantidad', 'Libre utilización', M.fmtQ], ['valor', `Valor (${S().org.moneda})`, (v) => M.fmt(v)]], M.mb52(S(), { material: val('k_mat'), centro: val('k_ce') }), { vacio: 'Sin stock.' }); };
  on('k_go', go);
  go();
}
function renderMMBE(el, p) {
  el.innerHTML = grupo('Resumen de stock', [F.txt('Material', 'e_mat', p.material || ultimo('Material') || 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.txt('Centro', 'e_ce', '', { list: 'dl-centro', hint: 'Vacío = todos' })].join('')) + botones([['e_go', '▶ Ejecutar', 'pri']]) + '<div id="e_res"></div>';
  const go = () => {
    const r = ejecutar('MMBE', 'Resumen de stock', () => M.mmbe(S(), { material: val('e_mat'), centro: val('e_ce') }));
    if (!r.ok) { $('#e_res').innerHTML = ''; return; }
    const d = r.datos;
    const filas = [{ niv: 0, txt: `Total ${d.material} – ${d.descripcion}`, libre: d.total, res: '', sub: Object.values(d.centros).reduce((a, c) => a + c.subcontratacionTotal, 0) }];
    for (const [c, x] of Object.entries(d.centros)) {
      filas.push({ niv: 1, txt: `Centro ${c} (${x.nombre})`, libre: x.libre, res: x.almacenes.reduce((a, y) => a + y.reservado, 0), sub: x.subcontratacionTotal });
      for (const a of x.almacenes) {
        filas.push({ niv: 2, txt: `Almacén ${a.almacen}`, libre: a.libre, res: a.reservado, sub: '' });
        for (const l of a.lotes) filas.push({ niv: 3, txt: `Lote ${l.lote}${l.bloqueado ? ' (bloqueado)' : ''}`, libre: l.libre, res: '', sub: '' });
      }
      for (const o of x.subcontratacion) filas.push({ niv: 2, txt: `Stock de subcontratación (O) – proveedor ${o.proveedor}${o.lote ? ' · lote ' + o.lote : ''}`, libre: '', res: '', sub: o.cantidad });
    }
    const ewm = S().ewmStock.filter((x) => x.material === d.material);
    $('#e_res').innerHTML = `<div class="sub">UM: ${esc(d.um)}</div>` + tabla([['txt', 'Nivel', (v, x) => `<span style="padding-left:${x.niv * 18}px">${x.niv ? '└ ' : ''}${esc(v)}</span>`], ['libre', 'Libre utilización', (v) => (v === '' ? '' : M.fmtQ(v))], ['res', 'Reservado', (v) => (v === '' ? '' : M.fmtQ(v))], ['sub', 'Stock en poder del proveedor (subcontratación)', (v) => (v === '' ? '' : M.fmtQ(v))]], filas) +
      grupo('Detalle EWM (nº de almacén EW03)', tabla([['ubicacion', 'Ubicación'], ['lote', 'Lote'], ['cantidad', 'Cantidad', M.fmtQ], ['series', 'Series', (v) => esc(v.join(', '))]], ewm, { vacio: 'Sin stock en EWM.' }));
  };
  on('e_go', go);
  go();
}

// ====================================================================== MB21 / MB23
function renderMB21(el) {
  el.innerHTML = grupo('Cabecera de reserva', [F.sel('Clase de movimiento', 'v_mov', [['301', movTxt('301')], ['201', movTxt('201')]], '301'), F.txt('Fecha de necesidad', 'v_fn', M.fechaMas(3), { type: 'date', req: true }), F.txt('Centro', 'v_ce', 'CT01', { list: 'dl-centro', req: true }), F.txt('Almacén', 'v_al', 'A001', { list: 'dl-almacen', req: true }), F.txt('Centro receptor (301)', 'v_cer', 'CT02', { list: 'dl-centro' }), F.txt('Almacén receptor (301)', 'v_alr', 'A002', { list: 'dl-almacen' }), F.txt('Centro de coste (201)', 'v_ceco', '', { list: 'dl-ceco' })].join('')) +
    grupo('Posición 1', [F.txt('Material', 'v_mat', 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.txt('Cantidad', 'v_q', '1', { req: true }), F.txt('Lote', 'v_lote', '', { list: 'dl-lote' })].join('')) +
    nota('MB21/MB23 figuran en la hoja Transacciones ("Reservas para traslado"); los casos SIM-RES-* son agregados de la suite del simulador.', 'info') + botones([['v_gr', '💾 Grabar', 'pri']]);
  on('v_gr', () => ejecutar('MB21', 'Grabar', (o) => M.mb21Crear(S(), { mov: val('v_mov'), fechaNecesidad: val('v_fn'), centro: val('v_ce'), almacen: val('v_al'), centroReceptor: val('v_cer'), almacenReceptor: val('v_alr'), ceco: val('v_ceco'), items: [{ material: val('v_mat'), cantidad: val('v_q'), lote: val('v_lote') }] }, o)));
}
function renderMB23(el) {
  el.innerHTML = grupo('Reserva', F.txt('Número de reserva', 'w_n', ultimo('Reserva'), { list: 'dl-reserva' })) + botones([['w_go', '▶ Visualizar', 'pri']]) + '<div id="w_res"></div>';
  const go = () => {
    const x = S().docs.reservas[val('w_n')];
    const r = ejecutar('MB23', 'Visualizar', () => ({ ok: !!x, mensajes: x ? [{ tipo: 'S', texto: `Reserva ${x.numero}: ${x.items.map((i) => `${i.material} necesaria ${M.fmtQ(i.cantidad)}, retirada ${M.fmtQ(i.retirada)}${i.final ? ' (retiro final)' : ''}`).join('; ')}.` }] : [{ tipo: 'E', texto: `La reserva ${val('w_n') || '(vacía)'} no existe.` }], docs: [] }));
    $('#w_res').innerHTML = r.ok ? kv([['Reserva', x.numero], ['Mov.', movTxt(x.mov)], ['Fecha de necesidad', x.fechaNecesidad], ['Emisor', `${x.centro}/${x.almacen}`], ['Receptor', x.mov === '301' ? `${x.centroReceptor}/${x.almacenReceptor}` : x.ceco]]) + tabla([['pos', 'Pos.'], ['material', 'Material'], ['lote', 'Lote'], ['cantidad', 'Cantidad necesaria', M.fmtQ], ['retirada', 'Cantidad retirada', M.fmtQ], ['final', 'Retiro final', (v) => (v ? '☑' : '☐')]], x.items) : '';
  };
  on('w_go', go);
  if (val('w_n')) go();
}

// ====================================================================== MI01 / MI04 / MI07
const vistaInv = (d) => kv([['Documento', d.numero], ['Centro / almacén', `${d.centro}/${d.almacen}`], ['Estado', d.estado], ['Doc. material', d.docMaterial || '']]) +
  tabla([['pos', 'Pos.'], ['material', 'Material'], ['lote', 'Lote'], ['libro', 'Stock contable', M.fmtQ], ['contado', 'Contado', (v) => (v == null ? '—' : M.fmtQ(v))], ['diferencia', 'Diferencia', (v) => (v == null ? '—' : M.fmtQ(v))]], d.items);
function renderMI01(el) {
  el.innerHTML = grupo('Crear documento de inventario físico', [F.txt('Centro', 'i_ce', 'CT01', { list: 'dl-centro', req: true }), F.txt('Almacén', 'i_al', 'A001', { list: 'dl-almacen', req: true }), F.txt('Material', 'i_mat', 'MAT-TST-0001', { list: 'dl-mat', req: true }), F.ro('Bloqueo de contabilización / stock contable', 'Stock contable congelado al crear (simulado)')].join('')) + botones([['i_gr', '💾 Grabar', 'pri']]) + '<div id="i_res"></div>';
  on('i_gr', () => { const r = ejecutar('MI01', 'Grabar', (o) => M.mi01Crear(S(), { centro: val('i_ce'), almacen: val('i_al'), material: val('i_mat') }, o)); if (r.ok) $('#i_res').innerHTML = vistaInv(r.datos); });
}
function renderMI04(el) {
  el.innerHTML = grupo('Introducir conteo', F.txt('Documento de inventario', 'c_doc', ultimo('Documento de inventario'), { list: 'dl-inv', req: true })) + botones([['c_go', '▶ Continuar', 'pri']]) + '<div id="c_res"></div>';
  on('c_go', () => {
    const d = S().docs.inventario[val('c_doc')];
    if (!d) { estado([{ tipo: 'E', texto: `El documento de inventario ${val('c_doc') || '(vacío)'} no existe.` }]); $('#c_res').innerHTML = ''; return; }
    $('#c_res').innerHTML = vistaInv(d) + grupo('Cantidades contadas', d.items.map((i) => F.txt(`Pos. ${i.pos} · ${i.material}${i.lote ? ' · lote ' + i.lote : ''}`, `c_q${i.pos}`, i.contado ?? '')).join('')) + botones([['c_gr', '💾 Grabar conteo', 'pri']]);
    on('c_gr', () => { const r = ejecutar('MI04', 'Grabar conteo', (o) => M.mi04Contar(S(), d.numero, Object.fromEntries(d.items.map((i) => [i.pos, val(`c_q${i.pos}`)])), o)); if (r.ok) { $('#c_go').click(); estado(r.mensajes); } });
  });
  if (val('c_doc')) $('#c_go').click();
}
function renderMI07(el) {
  el.innerHTML = grupo('Contabilizar diferencias', F.txt('Documento de inventario', 'd_doc', ultimo('Documento de inventario'), { list: 'dl-inv', req: true })) + botones([['d_go', '▶ Continuar', 'pri']]) + '<div id="d_res"></div>';
  on('d_go', () => {
    const d = S().docs.inventario[val('d_doc')];
    if (!d) { estado([{ tipo: 'E', texto: `El documento de inventario ${val('d_doc') || '(vacío)'} no existe.` }]); $('#d_res').innerHTML = ''; return; }
    const conDif = d.items.filter((i) => i.diferencia);
    $('#d_res').innerHTML = vistaInv(d) + (conDif.length ? grupo('Números de serie de la diferencia (materiales serializados)', conDif.map((i) => F.area(`Pos. ${i.pos}: ${i.diferencia > 0 ? 'sobrante → mov. 701' : 'faltante → mov. 702'} (${M.fmtQ(Math.abs(i.diferencia))})`, `d_s${i.pos}`, '', { rows: 2 }) + `<div class="fld"><label>&nbsp;</label><button class="btn sm d_prop" data-pos="${i.pos}">Proponer</button></div>`).join('')) : '') + botones([['d_cont', '💾 Contabilizar diferencias', 'pri']]);
    $$('.d_prop', el).forEach((b) => b.addEventListener('click', () => {
      const i = d.items.find((x) => x.pos === Number(b.dataset.pos));
      const p = proponerSeriesPara(i.diferencia > 0 ? '701' : '702', { material: i.material, cantidad: Math.abs(i.diferencia), centro: d.centro, almacen: d.almacen, lote: i.lote });
      if (p.series) $(`#d_s${i.pos}`).value = (i.diferencia < 0 ? p.series.slice(-Math.abs(i.diferencia)) : p.series).join('\n');
      estado([p.error ? { tipo: 'W', texto: p.error } : { tipo: 'S', texto: 'Series propuestas.' }]);
    }));
    on('d_cont', () => { const r = ejecutar('MI07', 'Contabilizar diferencias', (o) => M.mi07Contabilizar(S(), d.numero, { series: Object.fromEntries(conDif.map((i) => [i.pos, seriesTxt(val(`d_s${i.pos}`))])) }, o)); if (r.ok) { $('#d_go').click(); estado(r.mensajes); } });
  });
  if (val('d_doc')) $('#d_go').click();
}

// ====================================================================== SE16N
function renderSE16N(el) {
  el.innerHTML = grupo('Tabla', F.sel('Nombre de tabla', 't_tab', Object.entries(M.TABLAS_SE16N).map(([k, t]) => [k, `${k} – ${t}`]), 'MSEG')) + botones([['t_go', '▶ Ejecutar', 'pri']]) + nota('Vistas simuladas: los nombres de tabla/campo se usan como referencia didáctica sobre el estado JSON del sandbox.') + '<div id="t_res"></div>';
  on('t_go', () => {
    const f = M.se16n(S(), val('t_tab')) || [];
    ejecutar('SE16N', `Tabla ${val('t_tab')}`, () => ({ ok: true, mensajes: [{ tipo: 'S', texto: `${f.length} entrada(s) en ${val('t_tab')}.` }], docs: [] }));
    $('#t_res').innerHTML = tabla(Object.keys(f[0] || {}).map((k) => [k, k]), f, { vacio: 'Tabla sin entradas.' });
  });
}

export const PANTALLAS_MOV = {
  MIGO: { titulo: 'Contabilizar movimiento de mercancías', render: renderMIGO },
  MB1B: { titulo: 'Traslados (transferencia de stock)', render: renderMB1B },
  MBST: { titulo: 'Anular documento de material', render: renderMBST },
  MB51: { titulo: 'Lista de documentos de material', render: renderMB51 },
  MB52: { titulo: 'Stock por lista (existencias)', render: renderMB52 },
  MMBE: { titulo: 'Resumen de stock', render: renderMMBE },
  MB21: { titulo: 'Crear reserva', render: renderMB21 },
  MB23: { titulo: 'Visualizar reserva', render: renderMB23 },
  MI01: { titulo: 'Crear documento de inventario físico', render: renderMI01 },
  MI04: { titulo: 'Introducir conteo', render: renderMI04 },
  MI07: { titulo: 'Contabilizar diferencias de inventario', render: renderMI07 },
  SE16N: { titulo: 'Visualizar tablas (vistas simuladas)', render: renderSE16N },
};
export { SALIDAS };
