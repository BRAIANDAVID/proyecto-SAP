// Núcleo de la UI: estado, persistencia, barra de estado, registro de evidencias y helpers de formulario.
import { SIMULADAS, parsearComando } from '../engine/tcodes.js';
import { clone } from '../engine/engine.js';
import { espacioActual, tituloEspacio, ESPACIO_DE } from './catalog.js';
import { ico } from './icons.js';

export const app = {
  db: null, plan: null, ext: null, seed: null,
  casos: [], pasos: [], pantallas: {}, vistas: {},
  actual: { tipo: 'vista', id: 'INICIO', params: {} },
  confirmar: null, offline: false,
};

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const val = (id) => (document.getElementById(id)?.value ?? '').trim();
export const chk = (id) => !!document.getElementById(id)?.checked;
export const S = () => app.db.sistema;

// ---------------------------------------------------------------- API / persistencia
export async function api(ruta, opts = {}) {
  const r = await fetch(`/api/${ruta}`, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
  return r.json();
}
let timer = null;
export function guardar() {
  clearTimeout(timer);
  marcaGuardado('…');
  timer = setTimeout(async () => {
    try {
      await api('db', { method: 'PUT', body: app.db });
      marcaGuardado('Guardado en data/sandbox-db.json');
    } catch {
      localStorage.setItem('sandbox-db', JSON.stringify(app.db));
      marcaGuardado('Sin servidor: guardado en localStorage');
    }
  }, 250);
}
function marcaGuardado(t) { const el = $('#guardado'); if (el) el.textContent = t; }

// ---------------------------------------------------------------- Barra de estado
const ICONO = { S: '✔', I: 'ℹ', W: '⚠', E: '✖' };
export function estado(mensajes = []) {
  const bar = $('#status');
  if (!mensajes.length) { bar.className = 'status'; bar.innerHTML = ''; return; }
  const prio = ['E', 'S', 'W', 'I'];
  const principal = [...mensajes].sort((a, b) => prio.indexOf(a.tipo) - prio.indexOf(b.tipo))[0];
  bar.className = `status st-${principal.tipo}`;
  bar.innerHTML = `<span class="ic">${ICONO[principal.tipo]}</span><span class="txt">${esc(principal.texto)}</span>${mensajes.length > 1 ? `<button class="lnk" id="verMsgs">Registro de mensajes (${mensajes.length})</button>` : ''}`;
  $('#verMsgs')?.addEventListener('click', () => modal('Registro de mensajes', listaMensajes(mensajes)));
}
export const listaMensajes = (ms) => `<ul class="msgs">${ms.map((m) => `<li class="m-${m.tipo}"><b>${ICONO[m.tipo]} ${m.tipo}</b> ${esc(m.texto)}</li>`).join('')}</ul>`;

export function modal(titulo, html, botones = [{ txt: 'Cerrar' }]) {
  const d = document.createElement('div');
  d.className = 'modal-bg';
  d.innerHTML = `<div class="modal"><div class="modal-h">${esc(titulo)}</div><div class="modal-b">${html}</div><div class="modal-f">${botones.map((b, i) => `<button class="btn ${b.primario ? 'pri' : ''}" data-i="${i}">${esc(b.txt)}</button>`).join('')}</div></div>`;
  document.body.appendChild(d);
  return new Promise((ok) => {
    $$('.modal-f button', d).forEach((b) => b.addEventListener('click', () => { const i = Number(b.dataset.i); d.remove(); ok(botones[i].valor ?? i); }));
  });
}
export const confirmar = (titulo, texto) => modal(titulo, `<p>${texto}</p>`, [{ txt: 'Cancelar', valor: false }, { txt: 'Confirmar', valor: true, primario: true }]);

// ---------------------------------------------------------------- Ejecución de acciones + evidencias
// fn recibe opts ({confirmar}) y devuelve el resultado del motor.
export function ejecutar(tcode, accion, fn, clave = `${tcode}:${accion}`) {
  const opts = app.confirmar === clave ? { confirmar: true } : {};
  app.confirmar = null;
  const r = fn(opts);
  if (r.requiereConfirmacion) app.confirmar = clave;
  if (!r.verificado) registrar(tcode, accion, r);
  estado(r.mensajes);
  if (r.ok) { refrescarListas(); app.onCambio?.(); }
  guardar();
  return r;
}

export function registrar(tcode, accion, r) {
  const ui = app.db.ui;
  const ev = { id: (app.db.evidencias.at(-1)?.id || 0) + 1, ts: new Date().toISOString(), tcode, accion, ok: !!r.ok, mensajes: r.mensajes || [], docs: r.docs || [], caso: ui.casoActivo || null, paso: ui.pasoActivo || null };
  app.db.evidencias.push(ev);
  const ref = (app.db.referencias.ultimos ||= {});
  if (r.ok) for (const d of r.docs || []) ref[d.tipo] = d.numero;
  app.onEvidencia?.(ev);
}

// ---------------------------------------------------------------- Navegación
export function abrir(tcode, params = {}) {
  const t = parsearComando(tcode);
  if (app.pantallas[t]) {
    app.actual = { tipo: 'tx', id: t, params };
    app.confirmar = null;
    app.onAbrir?.(t);
    render();
    return true;
  }
  const enCatalogo = app.plan.transacciones.some((x) => x.transaccion.toUpperCase().split(/[\s/]+/).includes(t) || x.transaccion.toUpperCase() === t);
  estado([{ tipo: enCatalogo ? 'W' : 'E', texto: enCatalogo ? `La transacción ${t} figura en la hoja Transacciones pero no está simulada en este sandbox (ver Catálogo).` : `La transacción ${t || '(vacía)'} no existe en el sandbox.` }]);
  return false;
}
export function vista(id, params = {}) { app.actual = { tipo: 'vista', id, params }; render(); }

// Renderiza la vista o transacción actual dentro del canvas del launchpad.
// Transacciones: cabecera blanca tipo Object Page + cuerpo sobre fondo claro.
export function render() {
  const cont = $('#work');
  const a = app.actual;
  const def = a.tipo === 'tx' ? app.pantallas[a.id] : app.vistas[a.id];
  const esp = espacioActual(a);
  $('#cmd').value = a.tipo === 'tx' ? `/n${a.id}` : '';
  $$('#spaces button').forEach((b) => b.classList.toggle('on', b.dataset.vista === esp));
  const lbl = $('#sh_space_t');
  if (lbl) lbl.textContent = a.tipo === 'tx' ? (def.titulo || SIMULADAS[a.id] || a.id) : a.id === 'INICIO' ? 'Página de inicio' : tituloEspacio(esp);
  document.title = `${a.tipo === 'tx' ? `${a.id} · ` : ''}Simulador SAP S/4HANA (MM + EWM) · Sandbox ficticio`;
  if (a.tipo === 'tx') {
    const fav = app.esFavorito?.(a.id);
    cont.innerHTML = `<div class="op-h"><div class="op-in">
        <button class="op-back" id="op_back" title="Volver">${ico('back')}</button>
        <div class="op-tt"><div class="op-t">${esc(def.titulo || SIMULADAS[a.id] || '')}</div><div class="op-s"><span class="tx-code">${esc(a.id)}</span> ${esc(tituloEspacio(ESPACIO_DE[a.id]))}</div></div>
        <span class="sim-tag" title="Pantalla de práctica">SIMULADO · DATOS FICTICIOS</span>
        <button class="op-fav${fav ? ' on' : ''}" id="op_fav" title="${fav ? 'Quitar de favoritos' : 'Agregar a favoritos'}">${ico('star')}</button>
      </div></div><div class="op-b"><div class="tx-body"></div></div>`;
    $('#op_back').addEventListener('click', () => { const u = app.ultimaVista || { id: ESPACIO_DE[a.id] || 'INICIO' }; vista(u.id, u.params); });
    $('#op_fav').addEventListener('click', () => { app.alternarFavorito?.(a.id); render(); });
  } else {
    app.ultimaVista = a;
    cont.innerHTML = `<div class="pg"><div class="tx-body"></div></div>`;
  }
  def.render($('.tx-body', cont), a.params || {});
  cont.scrollTop = 0;
}

// ---------------------------------------------------------------- Helpers de formulario
const attrs = (o) => `${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.ro ? ' readonly' : ''}${o.list ? ` list="${o.list}"` : ''}${o.type ? ` type="${o.type}"` : ''}${o.w ? ` style="width:${o.w}"` : ''}`;
export const F = {
  txt: (lbl, id, v = '', o = {}) => `<div class="fld${o.cls ? ' ' + o.cls : ''}"><label for="${id}">${esc(lbl)}${o.req ? '<b class="req">*</b>' : ''}</label><input id="${id}" value="${esc(v)}"${attrs(o)}>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</div>`,
  area: (lbl, id, v = '', o = {}) => `<div class="fld"><label for="${id}">${esc(lbl)}${o.req ? '<b class="req">*</b>' : ''}</label><textarea id="${id}" rows="${o.rows || 3}"${attrs(o)}>${esc(v)}</textarea>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</div>`,
  sel: (lbl, id, opciones, v = '', o = {}) => `<div class="fld"><label for="${id}">${esc(lbl)}${o.req ? '<b class="req">*</b>' : ''}</label><select id="${id}">${opciones.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</div>`,
  chk: (lbl, id, v = false) => `<div class="fld fld-chk"><label><input type="checkbox" id="${id}"${v ? ' checked' : ''}> ${esc(lbl)}</label></div>`,
  ro: (lbl, v) => `<div class="fld"><label>${esc(lbl)}</label><div class="ro">${esc(v === '' || v == null ? '—' : v)}</div></div>`,
};
export const grupo = (titulo, html, cls = '') => `<fieldset class="grp ${cls}"><legend>${esc(titulo)}</legend><div class="grid">${html}</div></fieldset>`;
// Botones estilo Fiori: texto limpio (se quitan los símbolos decorativos iniciales).
const textoBoton = (t) => String(t).replace(/^[^\p{L}\p{N}(]+/u, '');
export const botones = (lista) => `<div class="toolbar">${lista.map(([id, txt, cls = '']) => `<button class="btn ${cls}" id="${id}">${textoBoton(txt)}</button>`).join('')}</div>`;
export const nota = (txt, tipo = 'sim') => `<div class="nota nota-${tipo}">${tipo === 'sim' ? '<b>Regla simulada del sandbox:</b> ' : ''}${txt}</div>`;
export function tabla(cols, filas, o = {}) {
  if (!filas.length) return `<div class="vacio">${esc(o.vacio || 'Sin datos.')}</div>`;
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${cols.map(([, t]) => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${filas.map((f, i) => `<tr${o.click ? ` class="clic" data-i="${i}"` : ''}>${cols.map(([k, , fn]) => { const h = fn ? fn(f[k], f) : esc(f[k] ?? ''); return `<td${String(h).replace(/<[^>]+>/g, '').length < 26 ? ' class="nw"' : ''}>${h}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function tabs(id, lista) {
  // lista: [[clave, titulo, html]]
  return `<div class="tabs" id="${id}"><div class="tab-h">${lista.map(([k, t], i) => `<button class="tab${i ? '' : ' on'}" data-tab="${k}">${esc(t)}</button>`).join('')}</div>${lista.map(([k, , h], i) => `<div class="tab-p${i ? '' : ' on'}" data-p="${k}">${h}</div>`).join('')}</div>`;
}
export function activarTabs(el) {
  $$('.tabs', el).forEach((t) => $$('.tab', t).forEach((b) => b.addEventListener('click', () => {
    $$('.tab', t).forEach((x) => x.classList.toggle('on', x === b));
    $$('.tab-p', t).forEach((p) => p.classList.toggle('on', p.dataset.p === b.dataset.tab));
  })));
}
export const on = (id, fn, ev = 'click') => document.getElementById(id)?.addEventListener(ev, fn);
export const ultimo = (tipo) => app.db.referencias?.ultimos?.[tipo] || '';
export const seriesTxt = (t) => String(t || '').split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);

// ---------------------------------------------------------------- Datalists (ayuda de búsqueda F4)
export function refrescarListas() {
  const s = S();
  const listas = {
    'dl-mat': Object.values(s.maestros.materiales).map((m) => [m.material, m.descripcion]),
    'dl-centro': Object.entries(s.org.centros).map(([k, c]) => [k, c.nombre]),
    'dl-almacen': Object.entries(s.org.centros).flatMap(([c, x]) => Object.keys(x.almacenes).map((a) => [a, `Centro ${c}`])),
    'dl-prov': Object.entries(s.maestros.proveedores).map(([k, p]) => [k, p.nombre]),
    'dl-ceco': Object.entries(s.maestros.centrosCoste).map(([k, c]) => [k, c.descripcion]),
    'dl-lote': Object.values(s.maestros.lotes).map((l) => [l.lote, `${l.material}${l.bloqueado ? ' (bloqueado)' : ''}`]),
    'dl-solped': Object.values(s.docs.solped).map((d) => [d.numero, `SolPed · ind. ${d.liberacion.indicador}`]),
    'dl-contrato': Object.values(s.docs.contratos).map((d) => [d.numero, `Contrato ${d.clase} · ${d.proveedor}`]),
    'dl-pedido': Object.values(s.docs.pedidos).map((d) => [d.numero, `Pedido · ${d.estado}`]),
    'dl-docmat': Object.values(s.docs.material).map((d) => [d.numero, `${d.items.map((i) => i.mov).join('/')} · ${d.fecha}${d.anuladoPor ? ' · anulado' : ''}`]),
    'dl-reserva': Object.values(s.docs.reservas).map((d) => [d.numero, `Reserva mov. ${d.mov}`]),
    'dl-inv': Object.values(s.docs.inventario).map((d) => [d.numero, `Inventario · ${d.estado}`]),
    'dl-entin': Object.values(s.docs.entregasEntrantes).map((d) => [d.numero, `Entrante · EM ${d.estadoEM}`]),
    'dl-entout': Object.values(s.docs.entregasSalida).map((d) => [d.numero, `Salida · SM ${d.estadoSM}`]),
    'dl-tarea': Object.values(s.docs.tareasEWM).map((d) => [d.numero, `${d.tipo} · ${d.estado}`]),
    'dl-bin': Object.entries(s.maestros.ewm.EW03.ubicaciones).map(([k, t]) => [k, t]),
  };
  const cont = $('#datalists');
  cont.innerHTML = Object.entries(listas).map(([id, items]) => `<datalist id="${id}">${items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</datalist>`).join('');
}

export function reemplazarSistema(sistema, referencias) {
  app.db.sistema = clone(sistema);
  if (referencias) app.db.referencias = referencias;
  refrescarListas();
  guardar();
}
