// Punto de entrada de la UI — Simulador SAP S/4HANA (MM + EWM) · SANDBOX FICTICIO
// Interfaz estilo Fiori Launchpad (shell bar, espacios, tiles). La lógica de negocio vive en engine/.
import { app, $, api, vista, render, estado, refrescarListas } from './ui/core.js';
import { PANTALLAS_MM } from './ui/screens-mm.js';
import { PANTALLAS_MOV } from './ui/screens-mov.js';
import { PANTALLAS_EWM } from './ui/screens-ewm.js';
import { VISTAS } from './ui/views.js';
import { renderLista, renderPanel } from './ui/panel.js';
import { registrarUso, esFavorito, alternarFavorito } from './ui/launchpad.js';
import { iniciarShell, actualizarBadge } from './ui/shell.js';

async function iniciar() {
  try {
    const [{ plan, ext }, db, seed] = await Promise.all([api('plan'), api('db'), api('seed')]);
    Object.assign(app, { plan, ext, db, seed });
  } catch (e) {
    $('#work').innerHTML = `<div class="pg"><div class="nota nota-sim"><b>No se pudo conectar con el servidor local.</b><br>Inicie el simulador con <code>npm start</code> y abra <code>http://127.0.0.1:5180</code>.<br><small>${e.message}</small></div></div>`;
    return;
  }
  app.casos = [...app.plan.casos, ...app.ext.casos];
  app.pasos = [...app.plan.pasos, ...app.ext.pasos];
  app.pantallas = { ...PANTALLAS_MM, ...PANTALLAS_MOV, ...PANTALLAS_EWM };
  app.vistas = VISTAS;
  app.db.referencias ||= {};
  app.db.ui ||= { casoActivo: null, pasoActivo: null };
  app.esFavorito = esFavorito;
  app.alternarFavorito = alternarFavorito;
  app.onAbrir = (t) => registrarUso(t);
  app.onEvidencia = () => { renderPanel(); actualizarBadge(); };
  app.onCambio = (completo) => {
    renderLista(); renderPanel(); actualizarBadge();
    // El launchpad muestra contadores y tareas en vivo: se refresca tras cada cambio de datos.
    if (completo || (app.actual.tipo === 'vista' && !['SNAPSHOTS', 'CONFIG', 'EVIDENCIAS'].includes(app.actual.id))) render();
  };
  app.onResultado = () => { if (app.actual.tipo === 'vista' && ['QA', 'CASOS'].includes(app.actual.id)) render(); };

  $('#sys').textContent = `${app.db.sistema.meta.sistema} (${app.db.sistema.meta.mandante}) · ${app.db.sistema.meta.usuario}`;
  $('#work').addEventListener('input', () => { app.confirmar = null; });
  iniciarShell();
  refrescarListas();
  renderLista();
  renderPanel();
  actualizarBadge();
  vista('INICIO');
  estado([{ tipo: 'I', texto: 'Sandbox listo. Busque una aplicación, escriba una transacción (p. ej. /nMM01) o abra la Suite QA.' }]);
}
iniciar();
