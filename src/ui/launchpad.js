// Launchpad estilo Fiori: "Mi página de inicio" (Tareas, Noticias, Páginas, Aplicaciones) y páginas de espacio.
// Solo presentación: las acciones de la bandeja llaman a las mismas funciones del motor que ME54N / ME29N / /SCWM/MON.
import * as M from '../engine/engine.js';
import { TABLAS_SE16N } from '../engine/engine.js';
import { app, S, $, $$, esc, abrir, ejecutar, estado, guardar, registrar, render } from './core.js';
import { ESPACIOS, ICONO_TX, FAVORITOS_DEFECTO, tituloTx, TODAS_TX } from './catalog.js';
import { ico } from './icons.js';

const v = Object.values;

// ---------------------------------------------------------------- Contadores en vivo de los tiles
export function contador(t, s = S()) {
  const D = s.docs;
  const n = (arr, lbl) => [arr.length, lbl];
  switch (t) {
    case 'MM01': case 'MM02': case 'MM03': return n(v(s.maestros.materiales), 'materiales');
    case 'MSC1N': return n(v(s.maestros.lotes), 'lotes');
    case 'MSC2N': return n(v(s.maestros.lotes).filter((l) => l.bloqueado), 'bloqueados');
    case 'IQ01': case 'IQ03': return n(v(s.maestros.series), 'series');
    case 'ME51N': case 'ME53N': return n(v(D.solped), 'SolPed');
    case 'ME54N': return n(v(D.solped).filter((x) => !M.solpedLiberada(x)), 'por liberar');
    case 'ME31K': case 'ME33K': return n(v(D.contratos), 'contratos');
    case 'ME21N': case 'ME23N': return n(v(D.pedidos), 'pedidos');
    case 'ME29N': return n(v(D.pedidos).filter((x) => x.requiereLiberacion && !x.liberado), 'por liberar');
    case 'MIGO': case 'MB51': case 'MBST': case 'MB1B': return n(v(D.material), 'documentos');
    case 'MB21': case 'MB23': return n(v(D.reservas), 'reservas');
    case 'MMBE': case 'MB52': return n(s.stock.filter((x) => x.cantidad > 0), 'posiciones');
    case 'MI01': return n(v(D.inventario), 'documentos');
    case 'MI04': return n(v(D.inventario).filter((x) => x.estado === 'Creado'), 'por contar');
    case 'MI07': return n(v(D.inventario).filter((x) => x.estado === 'Contado'), 'por contabilizar');
    case 'VL31N': return n(v(D.entregasEntrantes), 'entregas');
    case '/SCWM/PRDI': return n(v(D.entregasEntrantes).filter((x) => x.estadoEM !== 'Concluida'), 'pendientes EM');
    case 'VL01N': return n(v(D.entregasSalida), 'entregas');
    case 'VL02N': case '/SCWM/PRDO': return n(v(D.entregasSalida).filter((x) => x.estadoSM !== 'Concluida'), 'pendientes SM');
    case '/SCWM/MON': return n(v(D.tareasEWM).filter((x) => x.estado === 'Abierta'), 'tareas abiertas');
    case 'SE16N': return [Object.keys(TABLAS_SE16N).length, 'tablas'];
    default: return ['', ''];
  }
}

// ---------------------------------------------------------------- Uso de aplicaciones (favoritos / mayor uso / reciente)
const ui = () => app.db.ui;
export function registrarUso(t) {
  const u = (ui().usoTx ||= {});
  u[t] = { n: (u[t]?.n || 0) + 1, ts: new Date().toISOString() };
}
const favoritos = () => ui().favoritos || FAVORITOS_DEFECTO;
export const esFavorito = (t) => favoritos().includes(t);
export function alternarFavorito(t) {
  const f = [...favoritos()];
  ui().favoritos = f.includes(t) ? f.filter((x) => x !== t) : [...f, t];
  guardar();
}

export function tile(t) {
  const [num, lbl] = contador(t);
  return `<div class="tile" role="button" tabindex="0" data-tx="${esc(t)}" title="${esc(tituloTx(t))} (${esc(t)})">
    <button class="t-fav${esFavorito(t) ? ' on' : ''}" data-fav="${esc(t)}" title="${esFavorito(t) ? 'Quitar de favoritos' : 'Agregar a favoritos'}">${ico('star')}</button>
    <div class="t-t">${esc(tituloTx(t))}</div><div class="t-s">${esc(t)}</div>
    <div class="t-f"><span class="t-ic">${ico(ICONO_TX[t])}</span><span class="t-n">${esc(num)}<small>${esc(lbl)}</small></span></div>
  </div>`;
}
export function bindTiles(el, alCambiarFav) {
  $$('.tile', el).forEach((d) => {
    d.addEventListener('click', () => abrir(d.dataset.tx));
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(d.dataset.tx); } });
  });
  $$('[data-fav]', el).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); alternarFavorito(b.dataset.fav); alCambiarFav?.(); }));
}

// ---------------------------------------------------------------- Bandeja de tareas (documentos reales del sandbox)
const clave = (x) => `${x.tipo}:${x.numero}`;
const rechazados = () => (ui().bandejaRechazos ||= []);

export function tareasPendientes(s = S()) {
  const out = [];
  for (const sp of v(s.docs.solped)) {
    if (M.solpedLiberada(sp)) continue;
    const it = sp.items[0] || {};
    const pend = Object.entries(sp.liberacion.codigos).filter(([, ok]) => !ok).map(([k]) => k);
    out.push({ tipo: 'SolPed', numero: sp.numero, tcode: 'ME54N', titulo: `Solicitud de pedido ${sp.numero}`, accion: 'Liberar solicitud de pedido',
      filas: [['Material', it.material], ['Cantidad', `${M.fmtQ(it.cantidad)} ${it.um || ''}`], ['Centro', `${it.centro} / ${it.almacen || '—'}`], ['Códigos pendientes', pend.join(', ')]], fecha: sp.creado, pend });
  }
  for (const po of v(s.docs.pedidos)) {
    if (!po.requiereLiberacion || po.liberado) continue;
    const it = po.items[0] || {};
    const valor = po.items.reduce((a, x) => a + x.cantidad * x.precio, 0);
    out.push({ tipo: 'Pedido', numero: po.numero, tcode: 'ME29N', titulo: `Pedido de compras ${po.numero}`, accion: 'Liberar pedido de compras',
      filas: [['Proveedor', po.proveedor], ['Material', `${it.material} · ${M.fmtQ(it.cantidad)}`], ['Valor neto', `${M.fmt(valor)} ${s.org.moneda}`], ['Estado', po.estado]], fecha: po.creado });
  }
  for (const t of v(s.docs.tareasEWM)) {
    if (t.estado !== 'Abierta') continue;
    out.push({ tipo: 'Tarea', numero: t.numero, tcode: '/SCWM/MON', titulo: `Tarea de almacén ${t.numero}`, accion: 'Confirmar tarea de almacén',
      filas: [['Tipo', t.tipo], ['Material', `${t.material} · ${M.fmtQ(t.cantidad)}`], ['Origen → destino', `${t.ubicOrigen} → ${t.ubicDestino}`], ['Almacén', t.almacenEWM]], fecha: t.creada });
  }
  return out;
}

function autorizar(x) {
  const k = `BANDEJA:${clave(x)}`;
  if (x.tipo === 'SolPed') return ejecutar('ME54N', 'Autorizar (bandeja de tareas)', (o) => M.me54nLiberar(S(), x.numero, x.pend, o), k);
  if (x.tipo === 'Pedido') return ejecutar('ME29N', 'Autorizar (bandeja de tareas)', (o) => M.me29nLiberar(S(), x.numero, o), k);
  return ejecutar('/SCWM/MON', 'Autorizar / confirmar tarea (bandeja de tareas)', (o) => M.ewmConfirmarTarea(S(), x.numero, {}, o), k);
}
function rechazar(x) {
  rechazados().push({ clave: clave(x), ts: new Date().toISOString() });
  const r = { ok: true, docs: [], mensajes: [{ tipo: 'W', texto: `${x.titulo}: rechazo registrado solo en la bandeja de tareas del sandbox. El documento no cambia de estado (el simulador no modela el rechazo de liberación); sigue disponible en ${x.tcode}. [Regla simulada del sandbox]` }] };
  registrar(x.tcode, 'Rechazar (bandeja de tareas)', r);
  estado(r.mensajes);
  guardar();
}

function bandeja(s) {
  const rech = new Set(rechazados().map((r) => r.clave));
  const todas = tareasPendientes(s);
  const visibles = todas.filter((x) => !rech.has(clave(x)));
  const ocultas = todas.length - visibles.length;
  const card = (x) => `<article class="task" data-k="${esc(clave(x))}">
      <header><span class="task-ic">${ico(ICONO_TX[x.tcode])}</span><div><div class="task-t">${esc(x.titulo)}</div><div class="task-s">${esc(x.accion)} · <a href="#" data-open="${esc(x.tcode)}">${esc(x.tcode)}</a></div></div></header>
      <dl>${x.filas.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val ?? '—')}</dd>`).join('')}</dl>
      <footer><small>Creado ${esc(x.fecha || '')}</small><span><button class="tbtn ok" data-auth="${esc(clave(x))}">AUTORIZAR</button><button class="tbtn ko" data-rej="${esc(clave(x))}">RECHAZAR</button></span></footer>
    </article>`;
  return `<section class="lp-sec">
    <div class="lp-sh"><h2>Tareas (${visibles.length})</h2>${ocultas ? `<button class="lnk2" id="bj_show">Mostrar rechazadas (${ocultas})</button>` : ''}</div>
    ${visibles.length ? `<div class="tasks">${visibles.map(card).join('')}</div>` : `<div class="task-empty">${ico('check')}<div><b>No hay tareas pendientes.</b><br><small>Aquí aparecen las SolPed por liberar (ME54N), los pedidos por liberar (ME29N) y las tareas EWM abiertas (/SCWM/MON) del estado actual del sandbox.</small></div></div>`}
  </section>`;
}

// ---------------------------------------------------------------- Noticias + Páginas
const PAGINAS = [
  ['MM03', 'Datos maestros de materiales', 'MM01 · MM03', 'box', '#0070F2'],
  ['/SCWM/MON', 'Gestión EWM', '/SCWM/MON', 'warehouse', '#07838F'],
  ['/SCWM/PRDI', 'Entregas entrantes / salientes', '/SCWM/PRDI · /SCWM/PRDO', 'truckIn', '#7858FF'],
  ['MIGO', 'Movimientos de mercancías', 'MIGO', 'move', '#C35500'],
  ['MMBE', 'Stock', 'MMBE', 'stock', '#188918'],
  ['IQ03', 'Números de serie', 'IQ03', 'barcode', '#CC1785'],
];
function noticiasYPaginas() {
  const nCasos = app.casos.length;
  return `<section class="lp-2col">
    <div><div class="lp-sh"><h2>Noticias</h2></div>
      <article class="news">
        <div class="news-art" aria-hidden="true">${ico('grid')}</div>
        <div class="news-b">
          <div class="news-k">Ambiente de práctica</div>
          <h3>Simulador SAP S/4HANA — Ambiente de Práctica Ficticio</h3>
          <p>Sandbox local y offline para practicar el Plan E2E estándar MM / EWM: ${nCasos} casos, ${app.pasos.length} pasos detallados y ${TODAS_TX.length} transacciones simuladas.</p>
          <p class="news-warn">Datos y reglas de simulación ficticios, con fines de práctica / portfolio. Sin relación con datos productivos ni de clientes.</p>
          <div class="news-a"><button class="btn pri" id="nw_suite">Abrir Suite QA</button><button class="btn" id="nw_qa">Auditoría QA</button></div>
        </div>
      </article></div>
    <div><div class="lp-sh"><h2>Páginas</h2></div>
      <div class="pages">${PAGINAS.map(([t, tit, sub, ic, col]) => `<button class="page" style="--c:${col}" data-tx="${esc(t)}">${ico(ic)}<span><b>${esc(tit)}</b><small>${esc(sub)}</small></span></button>`).join('')}</div></div>
  </section>`;
}

// ---------------------------------------------------------------- Aplicaciones (Favoritos / Mayor uso / Uso reciente)
let pestApps = 'fav';
function listaApps() {
  const u = ui().usoTx || {};
  if (pestApps === 'fav') return favoritos();
  if (pestApps === 'uso') return Object.entries(u).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([t]) => t);
  return Object.entries(u).sort((a, b) => b[1].ts.localeCompare(a[1].ts)).slice(0, 12).map(([t]) => t);
}
function aplicaciones() {
  const lista = listaApps().filter((t) => TODAS_TX.includes(t));
  const vacio = { fav: 'Sin favoritos. Use la estrella de un tile para agregarlo.', uso: 'Todavía no se abrió ninguna aplicación.', rec: 'Todavía no se abrió ninguna aplicación.' }[pestApps];
  return `<section class="lp-sec" id="lp_apps">
    <div class="lp-sh"><h2>Aplicaciones</h2></div>
    <div class="ftabs">${[['fav', 'Favoritos'], ['uso', 'Mayor uso'], ['rec', 'Uso reciente']].map(([k, t]) => `<button class="${pestApps === k ? 'on' : ''}" data-ap="${k}">${t}</button>`).join('')}</div>
    ${lista.length ? `<div class="tiles">${lista.map(tile).join('')}</div>` : `<div class="vacio">${vacio}</div>`}
  </section>`;
}

export function vInicioLaunchpad(el) {
  const s = S();
  el.innerHTML = `<div class="lp">${bandeja(s)}${noticiasYPaginas()}${aplicaciones()}</div>`;
  bindInicio(el);
}
function bindInicio(el) {
  const refrescar = () => vInicioLaunchpad(el);
  const buscar = (k) => tareasPendientes().find((x) => clave(x) === k);
  $$('[data-auth]', el).forEach((b) => b.addEventListener('click', () => {
    const x = buscar(b.dataset.auth);
    if (!x) return;
    const r = autorizar(x);
    if (r.ok || r.requiereConfirmacion) refrescar();
    if (r.requiereConfirmacion) estado([...r.mensajes, { tipo: 'I', texto: 'Pulse AUTORIZAR nuevamente para confirmar (equivale a Enter sobre la advertencia).' }]);
  }));
  $$('[data-rej]', el).forEach((b) => b.addEventListener('click', () => { const x = buscar(b.dataset.rej); if (x) { rechazar(x); refrescar(); } }));
  $$('[data-open]', el).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); abrir(a.dataset.open); }));
  $('#bj_show')?.addEventListener('click', () => { ui().bandejaRechazos = []; guardar(); refrescar(); });
  $$('.page', el).forEach((b) => b.addEventListener('click', () => abrir(b.dataset.tx)));
  $('#nw_suite')?.addEventListener('click', () => app.abrirSuite?.());
  $('#nw_qa')?.addEventListener('click', () => { app.actual = { tipo: 'vista', id: 'QA', params: {} }; render(); });
  $$('[data-ap]', el).forEach((b) => b.addEventListener('click', () => { pestApps = b.dataset.ap; refrescar(); }));
  bindTiles(el, refrescar);
}

// ---------------------------------------------------------------- Páginas de espacio (Materiales, EWM, Calidad, Compras)
export function vEspacio(id) {
  return (el) => {
    const e = ESPACIOS.find((x) => x.id === id);
    const pintar = () => {
      el.innerHTML = `<div class="lp"><div class="pg-h"><h1>${esc(e.titulo)}</h1><p>${esc(e.desc)}</p></div>
        ${e.grupos.map(([g, ts]) => `<section class="lp-sec"><div class="lp-sh"><h2>${esc(g)}</h2></div><div class="tiles">${ts.map(tile).join('')}</div></section>`).join('')}</div>`;
      bindTiles(el, pintar);
    };
    pintar();
  };
}
