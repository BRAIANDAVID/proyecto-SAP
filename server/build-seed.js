// Genera data/seed-initial.json a partir del plan (Excel) + extensiones del simulador.
import { leerJSON, escribirJSON, RUTAS, RAIZ } from './paths.js';
import { crearDbInicial } from '../src/engine/db.js';
import path from 'node:path';

const db = crearDbInicial(leerJSON(RUTAS.plan), leerJSON(RUTAS.ext));
escribirJSON(RUTAS.seed, db);
console.log(`OK: seed con ${Object.keys(db.resultados.casos).length} casos y ${Object.keys(db.resultados.pasos).length} pasos en estado Pendiente -> ${path.relative(RAIZ, RUTAS.seed)}`);
