// Punto de entrada de la UI — Simulador SAP S/4HANA (MM + EWM) · SANDBOX FICTICIO
import { app, $, $$, api, abrir, vista, render, estado, refrescarListas } from './ui/core.js';
import { PANTALLAS_MM } from './ui/screens-mm.js';
import { PANTALLAS_MOV } from './ui/screens-mov.js';
import { PANTALLAS_EWM } from './ui/screens-ewm.js';
import { VISTAS } from './ui/views.js';
import { renderLista, renderPanel } from './ui/panel.js';

async function iniciar() {
  try {
    const [{ plan, ext }, db, seed] = await Promise.all([api('plan'), api('db'), api('seed')]);
    Object.assign(app, { plan, ext, db, seed });
  } catch (e) {
    $('#work').innerHTML = `<div class="nota nota-sim"><b>No se pudo conectar con el servidor local.</b><br>Inicie el simulador con <code>npm start</code> y abra <code>http://127.0.0.1:5180</code>.<br><small>${e.message}</small></div>`;
    return;
  }
  app.casos = [...app.plan.casos, ...app.ext.casos];
  app.pasos = [...app.plan.pasos, ...app.ext.pasos];
  app.pantallas = { ...PANTALLAS_MM, ...PANTALLAS_MOV, ...PANTALLAS_EWM };
  app.vistas = VISTAS;
  app.db.referencias ||= {};
  app.db.ui ||= { casoActivo: null, pasoActivo: null };
  app.onEvidencia = () => renderPanel();
  app.onCambio = (completo) => { renderLista(); renderPanel(); if (completo) render(); };
  app.onResultado = () => { if (app.actual.tipo === 'vista' && ['INICIO', 'CASOS'].includes(app.actual.id)) render(); };

  $('#sys').textContent = `${app.db.sistema.meta.sistema} (${app.db.sistema.meta.mandante}) · ${app.db.sistema.meta.usuario}`;
  $('#cmd').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const v = e.target.value.trim();
    if (!v || /^\/n$/i.test(v)) return vista('INICIO');
    abrir(v);
  });
  $('#cmd_go').addEventListener('click', () => $('#cmd').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
  $$('.nav button').forEach((b) => b.addEventListener('click', () => vista(b.dataset.vista)));
  $('#work').addEventListener('input', () => { app.confirmar = null; });
  $('#tg_panel').addEventListener('click', () => document.body.classList.toggle('con-panel'));
  refrescarListas();
  renderLista();
  if (app.db.ui.casoActivo) document.body.classList.add('con-panel');
  renderPanel();
  vista('INICIO');
  estado([{ tipo: 'I', texto: 'Sandbox listo. Escriba una transacción (p. ej. /nMM01) o elija un caso.' }]);
}
iniciar();
