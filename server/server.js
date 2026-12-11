// Servidor local (sin dependencias): sirve la UI y persiste el sandbox en JSON.
// Escucha SOLO en 127.0.0.1. Simulador de práctica con DATOS FICTICIOS.
import http from 'node:http';
import path from 'node:path';
import { readFileSync, existsSync, readdirSync, unlinkSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { RUTAS, RAIZ, leerJSON, escribirJSON, asegurarDb } from './paths.js';
import { construirReporte, aMarkdown, aCSV } from '../src/engine/report.js';

const PUERTO = Number(process.env.PORT) || 5180;
const HOST = '127.0.0.1';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function enviar(res, code, cuerpo, tipo = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extra });
  res.end(typeof cuerpo === 'string' || Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo));
}
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 50e6) mal(new Error('Cuerpo demasiado grande')); });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch (e) { mal(e); } });
  });
}
const idSnap = (t) => String(t).replace(/[^a-zA-Z0-9_-]/g, '');
const listarSnapshots = () => {
  if (!existsSync(RUTAS.snapshots)) return [];
  return readdirSync(RUTAS.snapshots).filter((f) => f.endsWith('.json')).map((f) => {
    const s = leerJSON(path.join(RUTAS.snapshots, f));
    return { id: s.id, nombre: s.nombre, tipo: s.tipo, caso: s.caso || null, creado: s.creado, incluyeResultados: !!s.resultados };
  }).sort((a, b) => b.creado.localeCompare(a.creado));
};

async function api(req, res, url) {
  const [, , recurso, id, sub] = url.pathname.split('/');
  const m = req.method;
  if (recurso === 'plan' && m === 'GET') return enviar(res, 200, { plan: leerJSON(RUTAS.plan), ext: leerJSON(RUTAS.ext) });
  if (recurso === 'seed' && m === 'GET') return enviar(res, 200, leerJSON(RUTAS.seed));
  if (recurso === 'db' && m === 'GET') return enviar(res, 200, asegurarDb());
  if (recurso === 'db' && m === 'PUT') {
    const db = await leerCuerpo(req);
    if (!db.sistema || !db.resultados) return enviar(res, 400, { error: 'Estructura de base inválida' });
    db.actualizado = new Date().toISOString();
    escribirJSON(RUTAS.db, db);
    return enviar(res, 200, { ok: true, actualizado: db.actualizado });
  }
  if (recurso === 'reset' && m === 'POST') {
    const { conservarResultados = true } = await leerCuerpo(req);
    const seed = leerJSON(RUTAS.seed);
    const actual = asegurarDb();
    const db = conservarResultados ? { ...actual, sistema: seed.sistema, referencias: {} } : seed;
    db.actualizado = new Date().toISOString();
    escribirJSON(RUTAS.db, db);
    return enviar(res, 200, db);
  }
  if (recurso === 'snapshots') {
    if (m === 'GET' && !id) return enviar(res, 200, listarSnapshots());
    if (m === 'POST' && !id) {
      const b = await leerCuerpo(req);
      const creado = new Date().toISOString();
      const nid = `${creado.replace(/[-:.TZ]/g, '').slice(0, 17)}-${idSnap(b.caso || b.tipo || 'manual')}`;
      const snap = { id: nid, nombre: String(b.nombre || 'Snapshot').slice(0, 120), tipo: b.tipo || 'manual', caso: b.caso || null, creado, sistema: b.sistema, referencias: b.referencias || {}, resultados: b.resultados || null };
      escribirJSON(path.join(RUTAS.snapshots, `${nid}.json`), snap);
      // conservar solo los últimos 15 automáticos
      const autos = listarSnapshots().filter((s) => s.tipo === 'auto');
      for (const s of autos.slice(15)) unlinkSync(path.join(RUTAS.snapshots, `${s.id}.json`));
      return enviar(res, 201, { id: nid });
    }
    const f = path.join(RUTAS.snapshots, `${idSnap(id)}.json`);
    if (!existsSync(f)) return enviar(res, 404, { error: 'Snapshot no encontrado' });
    if (m === 'GET') return enviar(res, 200, leerJSON(f));
    if (m === 'DELETE') { unlinkSync(f); return enviar(res, 200, { ok: true }); }
  }
  if (recurso === 'export' && m === 'POST') {
    const fmt = id;
    const db = asegurarDb();
    const rep = construirReporte(db, leerJSON(RUTAS.plan), leerJSON(RUTAS.ext));
    const sello = rep.generado.replace(/[-:]/g, '').slice(0, 15);
    const contenido = fmt === 'md' ? aMarkdown(rep) : fmt === 'csv' ? aCSV(rep) : JSON.stringify(rep, null, 2);
    const ext = fmt === 'md' ? 'md' : fmt === 'csv' ? 'csv' : 'json';
    mkdirSync(RUTAS.evidencias, { recursive: true });
    const archivo = path.join(RUTAS.evidencias, `reporte-evidencias-${sello}.${ext}`);
    writeFileSync(archivo, contenido);
    return enviar(res, 200, { ok: true, archivo: path.relative(RAIZ, archivo) });
  }
  return enviar(res, 404, { error: 'Ruta de API no encontrada' });
}

function estatico(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const f = path.normalize(path.join(RUTAS.src, rel));
  if (!f.startsWith(RUTAS.src + path.sep) || !existsSync(f) || !statSync(f).isFile()) return enviar(res, 404, 'No encontrado', 'text/plain; charset=utf-8');
  return enviar(res, 200, readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream');
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    return estatico(req, res, url);
  } catch (e) {
    console.error(e);
    return enviar(res, 500, { error: e.message });
  }
});

if (!existsSync(RUTAS.seed)) { console.error('Falta data/seed-initial.json. Ejecute: npm run build-seed'); process.exit(1); }
asegurarDb();
servidor.listen(PUERTO, HOST, () => {
  console.log('──────────────────────────────────────────────────────────────');
  console.log(' Simulador SAP S/4HANA (MM + EWM) — SANDBOX LOCAL FICTICIO');
  console.log(' Datos y reglas simulados con fines de práctica/portfolio.');
  console.log(`  ➜  http://${HOST}:${PUERTO}`);
  console.log('──────────────────────────────────────────────────────────────');
});
