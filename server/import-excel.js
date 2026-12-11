// Convierte docs/Plan_E2E_MM_EWM_estandar_completo.xlsx en data/plan-e2e.json
// sin alterar textos: el JSON es una copia literal y estructurada de las 7 hojas.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { leerXlsx } from './xlsx-reader.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origen = process.argv[2] || path.join(raiz, 'docs', 'Plan_E2E_MM_EWM_estandar_completo.xlsx');
const destino = path.join(raiz, 'data', 'plan-e2e.json');

const HOJAS = ['Leyenda', 'Transacciones', 'Precondiciones', 'Datos_ficticios', 'Casos_E2E', 'Pasos_detallados', 'Resumen'];
const txt = (v) => (v === null || v === undefined ? '' : String(v));

export function importar(ruta) {
  const h = leerXlsx(ruta);
  for (const n of HOJAS) if (!h[n]) throw new Error(`Falta la hoja "${n}" en el Excel`);
  const cuerpo = (n) => h[n].slice(1);
  const plan = {
    fuente: path.basename(ruta),
    advertencia: 'Copia literal del Excel. Todos los datos son ficticios (ver hoja Leyenda).',
    leyenda: h.Leyenda.map((f) => txt(f[0])),
    encabezados: Object.fromEntries(HOJAS.filter((n) => n !== 'Leyenda').map((n) => [n, h[n][0].map(txt)])),
    transacciones: cuerpo('Transacciones').map((f) => ({
      area: txt(f[0]), transaccion: txt(f[1]), descripcion: txt(f[2]), usadaEnPlan: txt(f[3]), notas: txt(f[4]),
    })),
    precondiciones: cuerpo('Precondiciones').map((f) => ({ num: Number(f[0]), texto: txt(f[1]), comoVerificar: txt(f[2]) })),
    datosFicticios: cuerpo('Datos_ficticios').map((f) => ({ concepto: txt(f[0]), valor: txt(f[1]), uso: txt(f[2]) })),
    casos: cuerpo('Casos_E2E').map((f) => ({
      id: txt(f[0]), orden: Number(f[1]), modulo: txt(f[2]), proceso: txt(f[3]), tipo: txt(f[4]),
      dependeDeTexto: txt(f[5]),
      dependeDe: txt(f[5]) === '-' || !txt(f[5]) ? [] : txt(f[5]).split(';').map((x) => x.trim()).filter(Boolean),
      precondicion: txt(f[6]), resultadoEsperado: txt(f[7]), criterioVerificacion: txt(f[8]),
      estado: txt(f[9]), resultadoReal: txt(f[10]),
    })),
    pasos: cuerpo('Pasos_detallados').map((f) => ({
      caso: txt(f[0]), paso: Number(f[1]), transaccion: txt(f[2]), accion: txt(f[3]),
      valores: txt(f[4]), resultadoEsperado: txt(f[5]), estado: txt(f[6]),
    })),
    resumen: cuerpo('Resumen').map((f) => ({ indicador: txt(f[0]), cantidad: f[1] })),
  };
  return plan;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const plan = importar(origen);
  writeFileSync(destino, JSON.stringify(plan, null, 2) + '\n');
  console.log(`OK: ${plan.casos.length} casos, ${plan.pasos.length} pasos, ${plan.transacciones.length} transacciones -> ${path.relative(raiz, destino)}`);
}
