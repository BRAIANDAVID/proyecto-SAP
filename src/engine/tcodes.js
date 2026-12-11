// Registro de transacciones SIMULADAS (el resto de la hoja Transacciones se muestra como catálogo).
export const SIMULADAS = {
  MM01: 'Crear material', MM02: 'Modificar material', MM03: 'Visualizar material',
  MSC1N: 'Crear lote', MSC2N: 'Modificar lote', IQ01: 'Crear números de serie', IQ03: 'Visualizar números de serie',
  ME51N: 'Crear solicitud de pedido', ME53N: 'Visualizar solicitud de pedido', ME54N: 'Liberar solicitud de pedido',
  ME31K: 'Crear contrato marco', ME33K: 'Visualizar contrato', ME21N: 'Crear pedido de compras', ME23N: 'Visualizar pedido de compras', ME29N: 'Liberar pedido de compras',
  MIGO: 'Contabilizar movimiento de mercancías', MB1B: 'Traslados (transferencia de stock)', MBST: 'Anular documento de material',
  MB21: 'Crear reserva', MB23: 'Visualizar reserva', MB51: 'Lista de documentos de material', MB52: 'Stock por lista', MMBE: 'Resumen de stock',
  MI01: 'Crear documento de inventario físico', MI04: 'Introducir conteo', MI07: 'Contabilizar diferencias de inventario',
  VL31N: 'Crear entrega entrante', VL01N: 'Crear entrega de salida', VL02N: 'Modificar entrega de salida (contabilizar SM)',
  '/SCWM/PRDI': 'Actualizar entregas entrantes en EWM', '/SCWM/MON': 'Monitor de almacén', '/SCWM/PRDO': 'Actualizar entregas salientes en EWM',
  SE16N: 'Visualizar tablas (vistas simuladas)',
};
export const CLAVE_SMOKE = ['MM03', 'ME21N', 'MB21', 'MIGO', 'MB1B', 'MBST', 'MI01', 'VL31N', '/SCWM/PRDI', '/SCWM/MON', '/SCWM/PRDO', 'MMBE', 'IQ03'];

// Interpreta lo escrito en la barra de comandos: /nMIGO, /n/SCWM/MON, mm03, /oMB51
export function parsearComando(txt) {
  let t = String(txt || '').trim().toUpperCase();
  if (t.startsWith('/N') || t.startsWith('/O')) t = t.slice(2);
  return t.trim();
}

// Extrae las transacciones simuladas mencionadas en el texto de un paso del Excel
export function tcodesDeTexto(texto) {
  const t = String(texto || '').toUpperCase();
  const claves = Object.keys(SIMULADAS).sort((a, b) => b.length - a.length);
  const out = [];
  for (const k of claves) {
    const re = new RegExp(`(^|[^A-Z0-9/])${k.replace(/\//g, '\\/')}(?![A-Z0-9])`);
    if (re.test(t) && !out.some((o) => o.includes(k))) out.push(k);
  }
  return out.sort((a, b) => t.indexOf(a) - t.indexOf(b));
}
