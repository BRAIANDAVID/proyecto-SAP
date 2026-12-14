// Shell bar estilo Fiori: búsqueda de aplicaciones / comandos /n, menús desplegables, notificaciones, ayuda y drawer.
import { app, $, $$, esc, abrir, vista, modal } from './core.js';
import { ESPACIOS, VISTAS_QA, ICONO_TX, tituloTx, TODAS_TX } from './catalog.js';
import { ico } from './icons.js';
import { tareasPendientes } from './launchpad.js';
import { abrirSuite, cerrarSuite, alternarAcople, seleccionarCaso, exportarEvidencias, restaurarSeed, crearSnapshot, prepararEstado } from './panel.js';
import { AVISO } from '../engine/report.js';

// ---------------------------------------------------------------- Popover genérico anclado a un botón
let popAbierto = null;
function cerrarPopover() { popAbierto?.remove(); popAbierto = null; }
function popover(ancla, html, bind, clase = '') {
  const mismo = popAbierto?.dataset.ancla === ancla.id;
  cerrarPopover();
  if (mismo) return;
  const d = document.createElement('div');
  d.className = `popover ${clase}`;
  d.dataset.ancla = ancla.id;
  d.innerHTML = html;
  document.body.appendChild(d);
  const r = ancla.getBoundingClientRect();
  const w = d.offsetWidth;
  d.style.top = `${r.bottom + 6}px`;
  d.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
  popAbierto = d;
  bind?.(d);
  $$('[data-go]', d).forEach((b) => b.addEventListener('click', () => { cerrarPopover(); vista(b.dataset.go); }));
}
document.addEventListener('mousedown', (e) => { if (popAbierto && !popAbierto.contains(e.target) && !e.target.closest(`#${popAbierto.dataset.ancla}`)) cerrarPopover(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cerrarPopover(); ocultarSugs(); } });

const item = (attrs, icono, txt, sub = '') => `<button class="pop-i" ${attrs}>${ico(icono)}<span>${esc(txt)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
const ICONO_ESP = { INICIO: 'grid', ESP_MM: 'box', ESP_EWM: 'warehouse', ESP_QM: 'flask', ESP_COMPRAS: 'cart', QA: 'audit' };

// ---------------------------------------------------------------- Búsqueda de aplicaciones / barra de comandos
let sugs = [];
let sel = -1;
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function buscar(q) {
  const n = norm(q.replace(/^\/[no]/i, '').trim());
  if (!n) return [];
  const apps = TODAS_TX.filter((t) => norm(t).includes(n) || norm(tituloTx(t)).includes(n)).slice(0, 8).map((t) => ({ tipo: 'tx', id: t, titulo: tituloTx(t), sub: t, icono: ICONO_TX[t] }));
  const casos = app.casos.filter((c) => norm(c.id).includes(n) || norm(c.proceso).includes(n)).slice(0, 5).map((c) => ({ tipo: 'caso', id: c.id, titulo: c.proceso, sub: `${c.id} · Suite QA`, icono: 'audit' }));
  return [...apps, ...casos];
}
function pintarSugs() {
  const box = $('#sugs');
  if (!sugs.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = sugs.map((s, i) => `<button class="sug${i === sel ? ' on' : ''}" data-i="${i}">${ico(s.icono)}<span><b>${esc(s.titulo)}</b><small>${esc(s.sub)}</small></span></button>`).join('');
  $$('.sug', box).forEach((b) => b.addEventListener('mousedown', (e) => { e.preventDefault(); activar(sugs[Number(b.dataset.i)]); }));
}
function ocultarSugs() { sugs = []; sel = -1; const b = $('#sugs'); if (b) b.hidden = true; }
function activar(s) {
  ocultarSugs();
  $('#cmd').blur();
  if (s.tipo === 'tx') abrir(s.id);
  else { seleccionarCaso(s.id); abrirSuite(); }
}
function bindBusqueda() {
  const inp = $('#cmd');
  inp.addEventListener('input', () => { sugs = buscar(inp.value); sel = -1; pintarSugs(); });
  inp.addEventListener('focus', () => { if (inp.value && !inp.value.startsWith('/n')) { sugs = buscar(inp.value); pintarSugs(); } else inp.select(); });
  inp.addEventListener('blur', () => setTimeout(ocultarSugs, 120));
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!sugs.length) return;
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + sugs.length) % sugs.length;
      pintarSugs();
      return;
    }
    if (e.key !== 'Enter') return;
    const v = inp.value.trim();
    if (sel >= 0 && sugs[sel]) return activar(sugs[sel]);
    ocultarSugs();
    if (!v || /^\/n$/i.test(v)) return vista('INICIO');
    // Comando /nXXXX o código exacto → transacción; texto libre → primera coincidencia.
    if (v.startsWith('/') || TODAS_TX.includes(v.toUpperCase())) return abrir(v);
    const r = buscar(v);
    if (r.length) return activar(r[0]);
    abrir(v);
  });
}

// ---------------------------------------------------------------- Notificaciones (badge = tareas pendientes)
export function actualizarBadge() {
  const b = $('#notif_n');
  if (!b || !app.db) return;
  const rech = new Set((app.db.ui.bandejaRechazos || []).map((r) => r.clave));
  const n = tareasPendientes().filter((x) => !rech.has(`${x.tipo}:${x.numero}`)).length;
  b.hidden = !n;
  b.textContent = n;
}
function notificaciones(btn) {
  const ev = [...app.db.evidencias].reverse().slice(0, 8);
  const n = Number($('#notif_n').textContent) || 0;
  const tipoEv = (e) => (e.mensajes.some((m) => m.tipo === 'E') ? 'E' : e.mensajes.some((m) => m.tipo === 'W') ? 'W' : e.ok ? 'S' : 'I');
  popover(btn, `<div class="pop-h">Notificaciones</div>
    ${n ? `<button class="pop-i strong" data-go="INICIO">${ico('check')}<span>${n} tarea(s) pendiente(s) en la bandeja<small>Mi página de inicio · Tareas</small></span></button>` : ''}
    <div class="pop-sec">Últimas evidencias registradas</div>
    ${ev.length ? ev.map((e) => `<div class="ntf n-${tipoEv(e)}"><b>${esc(e.tcode)}</b> · ${esc(e.accion)}<small>${esc(e.mensajes[0]?.texto || '')}</small><small class="ts">${esc(e.ts.slice(0, 19).replace('T', ' '))}${e.caso ? ` · ${esc(e.caso)}${e.paso ? ` paso ${esc(e.paso)}` : ''}` : ''}</small></div>`).join('') : '<div class="vacio">Sin evidencias todavía.</div>'}
    <button class="pop-i" data-go="EVIDENCIAS">${ico('list')}<span>Ver todas las evidencias</span></button>`, null, 'pop-w');
}

// ---------------------------------------------------------------- Ayuda
function ayuda() {
  modal('Ayuda del simulador', `<div class="help">
    <p class="nota nota-sim">${esc(AVISO)}</p>
    <h4>Navegación</h4>
    <ul><li><b>Mi página de inicio</b>: tareas pendientes reales del sandbox (AUTORIZAR / RECHAZAR), páginas rápidas y aplicaciones (Favoritos, Mayor uso, Uso reciente).</li>
    <li>Pestañas de espacios: <b>Materiales y Servicios</b>, <b>EWM Almacenes</b>, <b>Calidad (QM)</b>, <b>Compras e Inventario</b> y <b>Auditoría QA</b>.</li>
    <li>Campo de búsqueda: escriba el nombre de una aplicación, un código (<code>MIGO</code>), un comando (<code>/nMIGO</code>, <code>/n/SCWM/MON</code>) o un caso (<code>E2E-016</code>). <code>/n</code> solo vuelve al inicio.</li></ul>
    <h4>Ejecución de casos</h4>
    <ol><li>Abra <b>Suite QA</b> y elija un caso. Pulse <b>Activar</b> en un paso y luego su botón <code>/nXXXX</code>.</li>
    <li>Las advertencias (amarillo) se confirman volviendo a pulsar Grabar / Contabilizar (equivale a Enter en SAP GUI).</li>
    <li>Marque Pendiente / OK / Falla / Bloqueado y registre el resultado real. Use <b>Preparar estado</b> para casos con dependencias consumidas.</li>
    <li><b>Acoplar</b> deja el drawer fijo a la derecha mientras trabaja en la transacción.</li></ol>
    <h4>Barra de estado</h4><p>Verde = éxito, amarillo = advertencia, rojo = error, azul = información. "Registro de mensajes" muestra todos los mensajes de la última acción.</p>
  </div>`);
}

// ---------------------------------------------------------------- Inicialización
export function iniciarShell() {
  $('#sh_search_ic').innerHTML = ico('search');
  $('#sh_find').innerHTML = ico('search');
  $('#sh_notif').insertAdjacentHTML('afterbegin', ico('bell'));
  $('#sh_help').innerHTML = ico('help');
  $('#tg_panel').textContent = `Suite QA (${app.casos.length} casos)`;
  bindBusqueda();

  $('#sh_home').addEventListener('click', () => vista('INICIO'));
  $$('#spaces button').forEach((b) => b.addEventListener('click', () => vista(b.dataset.vista)));
  $('#sh_find').addEventListener('click', () => { document.body.classList.add('busqueda-on'); $('#cmd').focus(); });
  $('#cmd').addEventListener('blur', () => document.body.classList.remove('busqueda-on'));
  $('#sh_help').addEventListener('click', ayuda);
  $('#sh_notif').addEventListener('click', (e) => notificaciones(e.currentTarget));

  $('#sh_space').addEventListener('click', (e) => popover(e.currentTarget, `<div class="pop-h">Páginas</div>${ESPACIOS.map((x) => item(`data-go="${x.id}"`, ICONO_ESP[x.id], x.id === 'INICIO' ? 'Página de inicio' : x.titulo)).join('')}`));
  $('#sh_menu').addEventListener('click', (e) => popover(e.currentTarget, `<div class="pop-h">Navegación</div>
    ${ESPACIOS.map((x) => item(`data-go="${x.id}"`, ICONO_ESP[x.id], x.titulo)).join('')}
    <div class="pop-sec">Auditoría QA</div>${VISTAS_QA.map(([v, t]) => item(`data-go="${v}"`, 'audit', t)).join('')}
    <div class="pop-sec">Suite QA</div>${item('id="mn_suite"', 'dock', 'Abrir Suite QA (casos y pasos)')}`, (d) => {
    $('#mn_suite', d).addEventListener('click', () => { cerrarPopover(); abrirSuite(); });
  }));
  $('#sh_user').addEventListener('click', (e) => {
    const m = app.db.sistema.meta;
    popover(e.currentTarget, `<div class="pop-user">${ico('user')}<div><b>${esc(m.usuario)}</b><small>Usuario de práctica (ficticio)</small></div></div>
      <div class="pop-kv"><span>Sistema</span><b>${esc(m.sistema)}</b><span>Mandante</span><b>${esc(m.mandante)}</b><span>Persistencia</span><b>${esc($('#guardado').textContent || 'data/sandbox-db.json')}</b></div>
      <div class="nota nota-sim">${esc(AVISO)}</div>
      ${item('data-go="CONFIG"', 'edit', 'Configuración de reglas del sandbox')}`, null, 'pop-w');
  });
  $('#sh_reset').addEventListener('click', (e) => {
    const id = app.db.ui.casoActivo;
    popover(e.currentTarget, `<div class="pop-h">Reset / Snapshots</div>
      ${item('id="rs_snap"', 'download', 'Crear snapshot ahora', 'Incluye estado del sistema y resultados')}
      ${item('data-go="SNAPSHOTS"', 'list', 'Gestionar snapshots…', 'Restaurar o borrar desde data/snapshots/')}
      ${id ? item('id="rs_prep"', 'play', `Preparar estado para ${id}`, 'Seed + dependencias automáticas') : ''}
      <div class="pop-sec">Seed inicial</div>
      ${item('id="rs_s1"', 'undo', 'Sistema al seed (conservar resultados)')}
      ${item('id="rs_s2"', 'undo', 'Todo al seed (resultados a Pendiente)')}`, (d) => {
      $('#rs_snap', d).addEventListener('click', () => { cerrarPopover(); crearSnapshot(`Snapshot ${new Date().toLocaleString('es-AR')}`, 'manual', null); });
      $('#rs_prep', d)?.addEventListener('click', () => { cerrarPopover(); prepararEstado(id); });
      $('#rs_s1', d).addEventListener('click', () => { cerrarPopover(); restaurarSeed(true); });
      $('#rs_s2', d).addEventListener('click', () => { cerrarPopover(); restaurarSeed(false); });
    });
  });

  // Drawer Suite QA
  $('#tg_panel').addEventListener('click', () => (document.body.classList.contains('con-panel') ? cerrarSuite() : abrirSuite()));
  $('#fab').addEventListener('click', abrirSuite);
  $('#dr_close').addEventListener('click', cerrarSuite);
  $('#drawer_bg').addEventListener('click', cerrarSuite);
  $('#dr_dock').addEventListener('click', () => { alternarAcople(); $('#dr_dock').textContent = document.body.classList.contains('drawer-dock') ? 'Desacoplar' : 'Acoplar'; });
  $$('[data-exp]').forEach((b) => b.addEventListener('click', () => exportarEvidencias(b.dataset.exp)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('con-panel') && !document.body.classList.contains('drawer-dock') && !$('.modal-bg')) cerrarSuite(); });
  app.abrirSuite = abrirSuite;
}
