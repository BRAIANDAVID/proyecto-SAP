// Catálogo visual del launchpad: espacios (pestañas), grupos de tiles e iconos por transacción.
// Solo presentación: las transacciones y su lógica vienen de engine/tcodes.js y de las pantallas.
import { SIMULADAS } from '../engine/tcodes.js';

export const ESPACIOS = [
  { id: 'INICIO', titulo: 'Mi página de inicio' },
  {
    id: 'ESP_MM', titulo: 'Materiales y Servicios', desc: 'Datos maestros de materiales y consulta de stock.',
    grupos: [['Datos maestros de materiales', ['MM01', 'MM02', 'MM03']], ['Stock', ['MMBE', 'MB52']], ['Herramientas', ['SE16N']]],
  },
  {
    id: 'ESP_EWM', titulo: 'EWM Almacenes', desc: 'Entregas entrantes y salientes, tareas de almacén y monitor EWM (CT03 / EW03).',
    grupos: [['Entregas entrantes', ['VL31N', '/SCWM/PRDI']], ['Almacén', ['/SCWM/MON']], ['Entregas salientes', ['VL01N', '/SCWM/PRDO', 'VL02N']]],
  },
  {
    id: 'ESP_QM', titulo: 'Calidad (QM)', desc: 'Números de serie y lotes (incluido el bloqueo de lotes para calidad).',
    grupos: [['Números de serie', ['IQ01', 'IQ03']], ['Lotes', ['MSC1N', 'MSC2N']]],
  },
  {
    id: 'ESP_COMPRAS', titulo: 'Compras e Inventario', desc: 'Solicitudes, contratos, pedidos, movimientos de mercancías, reservas e inventario físico.',
    grupos: [
      ['Solicitudes de pedido', ['ME51N', 'ME53N', 'ME54N']],
      ['Contratos y pedidos', ['ME31K', 'ME33K', 'ME21N', 'ME23N', 'ME29N']],
      ['Movimientos de mercancías', ['MIGO', 'MB1B', 'MBST', 'MB51']],
      ['Reservas', ['MB21', 'MB23']],
      ['Inventario físico', ['MI01', 'MI04', 'MI07']],
    ],
  },
  { id: 'QA', titulo: 'Auditoría QA' },
];

// Vistas que se muestran dentro de la pestaña "Auditoría QA"
export const VISTAS_QA = [
  ['QA', 'Resumen'], ['CASOS', 'Casos E2E'], ['EVIDENCIAS', 'Evidencias'], ['SNAPSHOTS', 'Snapshots'],
  ['CONFIG', 'Configuración de reglas'], ['SMOKE', 'Smoke tests'], ['CATALOGO', 'Transacciones'], ['DATOS', 'Datos ficticios'],
];

export const ESPACIO_DE = {};
for (const e of ESPACIOS) for (const [, ts] of e.grupos || []) for (const t of ts) ESPACIO_DE[t] ||= e.id;

export function espacioActual(actual) {
  if (actual.tipo === 'tx') return ESPACIO_DE[actual.id] || 'INICIO';
  if (VISTAS_QA.some(([v]) => v === actual.id)) return 'QA';
  return actual.id;
}
export const tituloEspacio = (id) => ESPACIOS.find((e) => e.id === id)?.titulo || '';

export const ICONO_TX = {
  MM01: 'box', MM02: 'edit', MM03: 'eye', MSC1N: 'batch', MSC2N: 'batch', IQ01: 'barcode', IQ03: 'barcode',
  ME51N: 'doc', ME53N: 'doc', ME54N: 'check', ME31K: 'contract', ME33K: 'contract', ME21N: 'cart', ME23N: 'cart', ME29N: 'check',
  MIGO: 'move', MB1B: 'move', MBST: 'undo', MB51: 'list', MB52: 'stock', MMBE: 'stock', MB21: 'bookmark', MB23: 'bookmark',
  MI01: 'count', MI04: 'count', MI07: 'count', VL31N: 'truckIn', VL01N: 'truckOut', VL02N: 'truckOut',
  '/SCWM/PRDI': 'truckIn', '/SCWM/MON': 'monitor', '/SCWM/PRDO': 'truckOut', SE16N: 'table',
};

export const FAVORITOS_DEFECTO = ['MM03', 'ME21N', 'MIGO', 'MMBE', 'MB21', '/SCWM/MON', '/SCWM/PRDI', 'IQ03'];

export const tituloTx = (t) => SIMULADAS[t] || t;
export const TODAS_TX = Object.keys(SIMULADAS);
