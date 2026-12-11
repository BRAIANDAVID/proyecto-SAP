// Autopiloto: ejecuta cada caso con los valores literales del Excel.
// Se usa para (1) "Preparar estado" antes de un caso con dependencias y
// (2) la autoprueba del simulador (verifica que el motor se comporte como
// dice el resultado esperado del Excel). NO reemplaza la ejecución manual.
import * as M from './engine.js';

const V = {
  mat1: 'MAT-TST-0001', mat2: 'MAT-TST-0002', mat3: 'MAT-TST-0003', mat4: 'MAT-TST-0004',
  prov: 'PRV-TST-1001', provSub: 'PRV-TST-2002', ceco: 'CC-TST-01',
  sn1: 'SN-TST-0001', sn2: 'SN-TST-0002', lote: 'LT-TST-01', loteBloq: 'LT-TST-99',
  bin: 'BIN-TST-01', binMalo: 'BIN-NOEXISTE',
};

const vistasStd = (centro = 'CT01', almacen = 'A001') => ({
  compras: { grupoCompras: 'G01', umPedido: 'PI' },
  contabilidad: { claseValoracion: 'NUEVO', precioEstandar: 1000 },
  almacen: { centro, almacen },
});

class Falla extends Error {}
// Ejecuta una función del motor; si pide confirmación de advertencias, confirma.
function hacer(fn, ...args) {
  let r = fn(...args);
  if (r.requiereConfirmacion) {
    const a = args.slice();
    const last = a[a.length - 1];
    if (last && typeof last === 'object' && !Array.isArray(last) && ('confirmar' in last || 'tcode' in last || Object.keys(last).length === 0)) a[a.length - 1] = { ...last, confirmar: true };
    else a.push({ confirmar: true });
    r = fn(...a);
  }
  if (!r.ok) throw new Falla(r.mensajes.map((m) => `${m.tipo}: ${m.texto}`).join(' | '));
  return r;
}
const comprobar = (cond, txt) => { if (!cond) throw new Falla(`Verificación fallida: ${txt}`); };
const stockLibre = (s, centro, almacen, m = V.mat1) => s.stock.filter((x) => x.material === m && x.centro === centro && x.almacen === almacen && !x.especial).reduce((a, x) => a + x.cantidad, 0);

// esperado: 'ok' | { error: 'texto' } | 'segunModo:<clave>'
export const GUIONES = {
  'E2E-001': { esperado: 'ok', run: (s) => {
    hacer(M.mm01Crear, s, { material: V.mat1, tipo: 'MAT1', sector: 'TST', descripcion: 'Material de prueba serializado', umBase: 'PI', grupoArticulos: 'GRP-TST', perfilSerie: 'SER-TST', gestionLotes: true, vistas: vistasStd() });
    const m = M.mm03(s, V.mat1).datos;
    comprobar(m.vistas.compras && m.vistas.contabilidad && m.vistas.almacen, 'vistas Básica, Compras, Contabilidad y Almacén');
  } },
  'E2E-002': { esperado: 'ok', run: (s) => {
    hacer(M.mm01Crear, s, { material: V.mat2, tipo: 'MAT1', sector: 'TST', descripcion: 'Material de prueba con lote', umBase: 'PI', grupoArticulos: 'GRP-TST', gestionLotes: true, vistas: vistasStd() });
    comprobar(M.mm03(s, V.mat2).datos.gestionLotes, 'indicador de gestión de lotes');
  } },
  'E2E-003': { esperado: 'ok', run: (s) => hacer(M.mm01Crear, s, { material: V.mat3, tipo: 'MAT1', sector: 'TST', descripcion: 'Material básico de prueba', umBase: 'PI', grupoArticulos: 'GRP-TST' }) },
  'E2E-004': { esperado: { error: 'ya existe' }, run: (s) => M.mm01Inicial(s, { material: V.mat1, tipo: 'MAT1' }) },
  'E2E-005': { esperado: { error: 'campos obligatorios' }, run: (s) => M.mm01Crear(s, { material: V.mat4, tipo: 'MAT1', descripcion: 'Sin UM base', umBase: '', grupoArticulos: 'GRP-TST' }) },
  'E2E-006': { esperado: 'ok', run: (s) => {
    hacer(M.iq01Crear, s, { material: V.mat1, series: [V.sn1, V.sn2] });
    comprobar(M.iq03(s, { material: V.mat1 }).datos.every((x) => x.estado === 'AVLB'), 'series disponibles');
  } },
  'E2E-007': { esperado: { error: 'ya existe' }, run: (s) => M.iq01Crear(s, { material: V.mat1, series: [V.sn1] }) },
  'E2E-008': { esperado: 'ok', run: (s, c) => {
    const r = hacer(M.me51nCrear, s, { clase: 'SOLP', item: { material: V.mat1, cantidad: 10, fechaEntrega: M.fechaMas(14), centro: 'CT01', almacen: 'A001', precio: 1000, orgCompras: 'ORG-TST', grupoCompras: 'G01' } });
    c.solped = r.datos.numero;
    comprobar(r.datos.items[0].valor === 10000, 'valor total 10.000,00');
  } },
  'E2E-009': { esperado: 'segunModo:modoE2E009', run: (s) => M.me51nCrear(s, { clase: 'SOLP', item: { material: V.mat1, cantidad: 10, fechaEntrega: M.fechaMas(14), centro: 'CT01', almacen: 'A001', precio: '', orgCompras: 'ORG-TST', grupoCompras: 'G01' } }) },
  'E2E-010': { esperado: 'ok', run: (s, c) => {
    const sp = s.docs.solped[c.solped];
    const r = hacer(M.me54nLiberar, s, c.solped, Object.keys(sp.liberacion.codigos), {});
    comprobar(r.datos.liberacion.indicador === '3', 'indicador de liberación 3');
  } },
  'E2E-011': { esperado: 'ok', run: (s, c) => {
    const ref = hacer(M.me31kReferencia, s, c.solped, {});
    const p = ref.datos.posiciones[0];
    const r = hacer(M.me31kCrear, s, { clase: 'CPRO', proveedor: V.prov, orgCompras: 'ORG-TST', grupoCompras: 'G01', validoDesde: M.hoy(), validoHasta: M.fechaMas(365), refSolPed: c.solped, items: [{ posSolPed: p.pos, material: p.material, cantidadPrevista: p.cantidad, precioNeto: 1000, condicion: 'PB00', centro: p.centro, almacen: p.almacen }] });
    c.contrato = r.datos.numero;
  } },
  'E2E-012': { esperado: 'segunModo:modoE2E012', run: (s, c) => M.me31kReferencia(s, c.solped) },
  'E2E-013': { esperado: 'ok', run: (s, c) => {
    const p = hacer(M.me21nPropuesta, s, c.contrato).datos;
    const r = hacer(M.me21nCrear, s, { ...p, items: p.items.map((i) => ({ ...i, cantidad: 10 })) });
    c.pedido = r.datos.numero;
    comprobar(r.datos.proveedor === V.prov && r.datos.items[0].precio === 1000 && r.datos.items[0].cantidad === 10, 'proveedor, precio y cantidad heredados');
  } },
  'E2E-014': { esperado: { error: 'cantidad inválida' }, run: (s, c) => {
    const p = M.me21nPropuesta(s, c.contrato).datos;
    return M.me21nCrear(s, { ...p, items: p.items.map((i) => ({ ...i, cantidad: 0 })) });
  } },
  'E2E-015': { esperado: 'ok', run: (s, c) => {
    hacer(M.me29nLiberar, s, c.pedido, {});
    comprobar(s.docs.pedidos[c.pedido].estado === 'Activo', 'estado Activo');
  } },
  'E2E-016': { esperado: 'ok', run: (s, c) => {
    const series = [V.sn1, V.sn2, ...M.proponerSeries(s, V.mat1, 8, [V.sn1, V.sn2])];
    const r = hacer(M.migoContabilizar, s, { accion: 'A01', mov: '101', pedido: c.pedido, item: { posPedido: 10, cantidad: 10, lote: V.lote, series } }, {});
    c.docEM = r.datos.numero;
    comprobar(stockLibre(s, 'CT01', 'A001') === 10, 'stock 10 en CT01');
  } },
  'E2E-017': { esperado: { error: 'no disponible' }, run: (s, c) => M.migoContabilizar(s, { accion: 'A01', mov: '101', pedido: c.pedido, item: { posPedido: 10, cantidad: 1, lote: V.lote, series: [V.sn1] } }) },
  'E2E-018': { esperado: 'segunModo:modoE2E018', run: (s, c) => M.migoContabilizar(s, { accion: 'A01', mov: '101', pedido: c.pedido, item: { posPedido: 10, cantidad: 12, lote: V.lote, series: M.proponerSeries(s, V.mat1, 12) } }) },
  'E2E-019': { esperado: { error: 'bloqueado' }, run: (s, c) => M.migoContabilizar(s, { accion: 'A01', mov: '101', pedido: c.pedido, item: { posPedido: 10, cantidad: 1, lote: V.loteBloq, series: M.proponerSeries(s, V.mat1, 1) } }) },
  'E2E-020': { esperado: 'ok', run: (s, c) => {
    const r = hacer(M.mbstAnular, s, { numero: c.docEM }, {});
    c.docAnulacion = r.datos.numero;
    comprobar(stockLibre(s, 'CT01', 'A001') === 0, 'stock en cero');
  } },
  'E2E-021': { esperado: { error: 'ya fue anulado' }, run: (s, c) => M.mbstAnular(s, { numero: c.docEM }) },
  'E2E-022': { esperado: 'ok', run: (s) => {
    hacer(M.mb1bContabilizar, s, { mov: '301', item: { material: V.mat1, centro: 'CT01', almacen: 'A001', centroDest: 'CT02', almacenDest: 'A002', cantidad: 1, series: [V.sn2] } }, {});
    comprobar(stockLibre(s, 'CT01', 'A001') === 9 && stockLibre(s, 'CT02', 'A002') === 1, 'CT01 -1 y CT02 +1');
    comprobar(s.maestros.series[`${V.mat1}|${V.sn2}`].centro === 'CT02', 'serie en el nuevo centro');
  } },
  'E2E-023': { esperado: { error: 'stock insuficiente' }, run: (s) => M.mb1bContabilizar(s, { mov: '301', item: { material: V.mat1, centro: 'CT02', almacen: 'A002', centroDest: 'CT01', almacenDest: 'A001', lote: V.lote, cantidad: 5, series: [V.sn2] } }) },
  'E2E-024': { esperado: { error: 'no disponible en origen' }, run: (s) => M.mb1bContabilizar(s, { mov: '301', item: { material: V.mat1, centro: 'CT01', almacen: 'A001', centroDest: 'CT02', almacenDest: 'A002', lote: V.lote, cantidad: 1, series: [V.sn2] } }) },
  'E2E-025': { esperado: 'ok', run: (s, c) => {
    hacer(M.migoContabilizar, s, { accion: 'A02', mov: '122', pedido: c.pedido, item: { posPedido: 10, cantidad: 1, series: [V.sn1] } }, {});
    comprobar(stockLibre(s, 'CT01', 'A001') === 9, 'stock descontado');
  } },
  'E2E-026': { esperado: 'ok', run: (s) => {
    hacer(M.migoContabilizar, s, { accion: 'A07', mov: '551', ceco: V.ceco, item: { material: V.mat1, centro: 'CT01', almacen: 'A001', cantidad: 1, series: [V.sn1] } }, {});
    comprobar(stockLibre(s, 'CT01', 'A001') === 9, 'stock descontado');
  } },
  'E2E-027': { esperado: 'ok', run: (s) => {
    hacer(M.migoContabilizar, s, { accion: 'A07', mov: '541', proveedor: V.provSub, item: { material: V.mat1, centro: 'CT01', almacen: 'A001', cantidad: 1, series: [V.sn2] } }, {});
    comprobar(M.mmbe(s, { material: V.mat1 }).datos.centros.CT01.subcontratacionTotal === 1, 'stock de subcontratación visible');
  } },
  'E2E-028': { esperado: 'ok', run: (s) => {
    hacer(M.migoContabilizar, s, { accion: 'A01', mov: '542', proveedor: V.provSub, item: { material: V.mat1, centro: 'CT01', almacen: 'A001', cantidad: 1, series: [V.sn2] } }, {});
    comprobar(M.mmbe(s, { material: V.mat1 }).datos.centros.CT01.subcontratacionTotal === 0, 'stock de subcontratación en cero');
  } },
  'E2E-029': { esperado: 'ok', run: (s) => {
    const d = hacer(M.mi01Crear, s, { centro: 'CT01', almacen: 'A001', material: V.mat1 }, {}).datos;
    hacer(M.mi04Contar, s, d.numero, { 1: 9 }, {});
    const sn = M.seriesEn(s, V.mat1, { centro: 'CT01', almacen: 'A001', especial: '' }).slice(-1).map((x) => x.serie);
    const r = hacer(M.mi07Contabilizar, s, d.numero, { series: { 1: sn } }, {});
    comprobar(r.datos.items[0].mov === '702', 'documento 702');
  } },
  'E2E-030': { esperado: 'ok', run: (s, c) => {
    const r = hacer(M.vl31nCrear, s, { pedido: c.pedido, fechaEntrega: M.fechaMas(2), idExterno: 'EXT-TST-0001', item: { posPedido: 10, cantidad: 1, lote: V.lote, series: [V.sn2] } }, {});
    c.entregaEntrante = r.datos.numero;
  } },
  'E2E-031': { esperado: 'ok', run: (s, c) => {
    hacer(M.prdiEntrada, s, c.entregaEntrante, {});
    const t = hacer(M.ewmCrearTarea, s, { almacenEWM: 'EW03', entregaEntrante: c.entregaEntrante, ubicDestino: V.bin }, {}).datos;
    hacer(M.ewmConfirmarTarea, s, t.numero, {}, {});
    comprobar(s.ewmStock.some((x) => x.ubicacion === V.bin && x.cantidad === 1), 'stock visible en BIN-TST-01');
  } },
  'E2E-032': { esperado: { error: 'no válida' }, run: (s, c) => {
    const t = hacer(M.ewmCrearTarea, s, { almacenEWM: 'EW03', entregaEntrante: c.entregaEntrante, ubicDestino: V.bin }, {}).datos;
    return M.ewmConfirmarTarea(s, t.numero, { ubicDestinoReal: V.binMalo });
  } },
  'E2E-033': { esperado: 'ok', run: (s, c) => {
    const es = hacer(M.vl01nCrear, s, { centro: 'CT03', almacen: 'EW03', material: V.mat1, cantidad: 1, fecha: M.hoy() }, {}).datos;
    c.entregaSalida = es.numero;
    const t = hacer(M.prdoCrearPicking, s, es.numero, {}, {}).datos;
    hacer(M.ewmConfirmarTarea, s, t.numero, {}, {});
    hacer(M.prdoContabilizarSalida, s, es.numero, {});
    comprobar(!s.ewmStock.some((x) => x.material === V.mat1), 'stock en EWM descontado');
  } },
  'E2E-034': { esperado: { error: 'stock insuficiente' }, run: (s, c) => M.prdoCrearPicking(s, c.entregaSalida, { cantidad: 20 }) },

  // ---- Suite agregada del simulador
  'SIM-MAT-01': { esperado: 'ok', run: (s) => {
    hacer(M.mm01Crear, s, { material: V.mat4, tipo: 'MAT1', sector: 'TST', descripcion: 'Transformador de prueba (genérico, ficticio)', umBase: 'PI', grupoArticulos: 'GRP-TST', perfilSerie: 'SER-TST', gestionLotes: false, vistas: vistasStd() });
    const m = M.mm03(s, V.mat4).datos;
    comprobar(m.perfilSerie && !m.gestionLotes, 'serie obligatoria y sin lote');
  } },
  'SIM-MAT-02': { esperado: 'ok', run: (s) => hacer(M.iq01Crear, s, { material: V.mat4, series: ['SN-TRF-0001', 'SN-TRF-0002'] }) },
  'SIM-MAT-03': { esperado: { error: 'no está sujeto a gestión de lotes' }, run: (s) => M.msc1nCrear(s, { material: V.mat4, lote: V.lote }) },
  'SIM-RES-01': { esperado: 'ok', run: (s, c) => {
    const r = hacer(M.mb21Crear, s, { mov: '301', fechaNecesidad: M.fechaMas(3), centro: 'CT01', almacen: 'A001', centroReceptor: 'CT02', almacenReceptor: 'A002', items: [{ material: V.mat1, cantidad: 1, lote: V.lote }] }, {});
    c.reserva = r.datos.numero;
  } },
  'SIM-RES-02': { esperado: 'ok', run: (s, c) => {
    comprobar(!!s.docs.reservas[c.reserva], 'reserva visible en MB23');
    comprobar(M.mmbe(s, { material: V.mat1 }).datos.centros.CT01.almacenes[0].reservado === 1, 'MMBE muestra 1 PI reservada');
  } },
  'SIM-RES-03': { esperado: 'ok', run: (s, c) => {
    hacer(M.mb1bContabilizar, s, { mov: '301', reserva: c.reserva, posReserva: 1, item: { material: V.mat1, centro: 'CT01', almacen: 'A001', centroDest: 'CT02', almacenDest: 'A002', lote: V.lote, cantidad: 1, series: [V.sn2] } }, {});
    comprobar(s.docs.reservas[c.reserva].items[0].final, 'reserva con retiro final');
  } },
  'SIM-RES-04': { esperado: { error: 'cantidad inválida' }, run: (s) => M.mb21Crear(s, { mov: '301', fechaNecesidad: M.fechaMas(3), centro: 'CT01', almacen: 'A001', centroReceptor: 'CT02', almacenReceptor: 'A002', items: [{ material: V.mat1, cantidad: 0 }] }) },
};

export function todosLosCasos(plan, ext) {
  return [...plan.casos, ...(ext?.casos || [])];
}

// Cierre transitivo de dependencias, ordenado por (suite, orden)
export function cierreDependencias(casos, id) {
  const porId = Object.fromEntries(casos.map((c) => [c.id, c]));
  const vistos = new Set();
  const visitar = (x) => { for (const d of porId[x]?.dependeDe || []) if (!vistos.has(d)) { vistos.add(d); visitar(d); } };
  visitar(id);
  const idx = (c) => casos.indexOf(porId[c]);
  return [...vistos].sort((a, b) => idx(a) - idx(b));
}

function interpretar(esperado, r, config) {
  let tipo = esperado;
  if (typeof esperado === 'string' && esperado.startsWith('segunModo:')) {
    const modo = config[esperado.split(':')[1]];
    tipo = modo === 'estricto' ? { error: '' } : 'advertencia';
  }
  const mensajes = r?.mensajes || [];
  const errores = mensajes.filter((m) => m.tipo === 'E').map((m) => m.texto.toLowerCase());
  if (tipo === 'ok') return { esperadoTxt: 'Contabiliza/graba sin errores', coincide: !errores.length };
  if (tipo === 'advertencia') return { esperadoTxt: 'Advierte (pide confirmación) sin bloquear', coincide: !!r?.requiereConfirmacion && !errores.length };
  const txt = tipo.error.toLowerCase();
  return { esperadoTxt: `Rechaza con mensaje que contiene "${tipo.error || 'error'}"`, coincide: errores.some((e) => e.includes(txt)) };
}

// Ejecuta un caso sobre el estado s (mutándolo). ctx guarda números de documentos.
export function ejecutarGuion(s, id, ctx) {
  const g = GUIONES[id];
  if (!g) return { id, coincide: null, detalle: 'Caso sin guion automático.' };
  try {
    const r = g.run(s, ctx) || { ok: true, mensajes: [] };
    const it = interpretar(g.esperado, r, s.config);
    return { id, coincide: it.coincide, esperado: it.esperadoTxt, mensajes: r.mensajes || [], detalle: it.coincide ? 'Comportamiento coincide con el resultado esperado' : 'Comportamiento distinto al esperado' };
  } catch (e) {
    if (e instanceof Falla) {
      const it = interpretar(g.esperado, null, s.config);
      return { id, coincide: false, esperado: it.esperadoTxt, mensajes: [{ tipo: 'E', texto: e.message }], detalle: 'Falla al ejecutar el guion' };
    }
    throw e;
  }
}

// Prepara un estado con las dependencias del caso ejecutadas (solo guiones).
export function prepararEstado(sistemaBase, casos, id) {
  const s = M.clone(sistemaBase);
  const ctx = {};
  const pasos = [];
  for (const dep of cierreDependencias(casos, id)) {
    const r = ejecutarGuion(s, dep, ctx);
    pasos.push(r);
    if (r.coincide === false) return { ok: false, sistema: s, ctx, pasos, error: `No se pudo preparar: la dependencia ${dep} falló (${r.mensajes.map((m) => m.texto).join(' | ')})` };
  }
  return { ok: true, sistema: s, ctx, pasos };
}

// Autoprueba aislada de un caso (no toca el estado del usuario)
export function autoprueba(sistemaBase, casos, id) {
  const prep = prepararEstado(sistemaBase, casos, id);
  if (!prep.ok) return { id, coincide: false, detalle: prep.error, mensajes: [] };
  const r = ejecutarGuion(prep.sistema, id, prep.ctx);
  return { ...r, dependencias: prep.pasos.map((p) => p.id) };
}
