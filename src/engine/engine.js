// =====================================================================
// Motor de reglas del Simulador SAP S/4HANA (MM + EWM) — SANDBOX FICTICIO
// Todas las reglas son una SIMULACIÓN con fines de práctica/portfolio.
// No reproduce el código de SAP ni usa datos productivos o de clientes.
// Módulo puro (ESM): se usa igual en el navegador y en Node (tests).
// =====================================================================

export const clone = (o) => JSON.parse(JSON.stringify(o));
export const up = (x) => String(x ?? '').trim().toUpperCase();
export const hoy = () => new Date().toISOString().slice(0, 10);
export const fechaMas = (dias) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);
export const fmt = (n, dec = 2) => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const fmtQ = (n) => Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 3 });

export const ETIQUETA_SIM = 'Regla simulada del sandbox';

export const MOV_TXT = {
  101: 'EM para pedido', 102: 'Anulación EM para pedido', 122: 'Devolución a proveedor', 123: 'Anulación de devolución',
  201: 'SM para centro de coste', 202: 'Anulación SM centro de coste', 301: 'Traspaso centro a centro', 302: 'Anulación traspaso centro a centro',
  541: 'Traspaso a stock de subcontratación (proveedor)', 542: 'Retorno desde stock de subcontratación', 551: 'SM para desguace',
  552: 'Anulación SM desguace', 601: 'SM para entrega', 602: 'Anulación SM para entrega',
  701: 'EM por diferencia de inventario', 702: 'SM por diferencia de inventario',
};
const MOV_INVERSO = { 101: '102', 122: '123', 201: '202', 551: '552', 301: '302', 541: '542', 542: '541', 701: '702', 702: '701', 601: '602' };

export const ESTADO_SERIE = {
  AVLB: 'AVLB – Disponible (sin stock)',
  ESTO: 'ESTO – En almacén',
  EDEL: 'EDEL – Entregada / dada de baja',
};

export const CONFIG_DEFECTO = () => ({
  modoE2E009: 'estandar', // SolPed sin precio: estandar = advierte / estricto = bloquea
  modoE2E012: 'estandar', // Contrato con SolPed sin liberar
  modoE2E018: 'estandar', // EM con cantidad mayor a la pedida
  toleranciaExcesoEM: 0, // % de tolerancia por exceso en EM (modo estricto)
  estrategiaSolPed: 'dos_codigos', // 'simple' (1 código) | 'dos_codigos'
  pedidoConLiberacion: true, // el pedido general requiere ME29N
  seriesAutoEnEM: true, // series inexistentes se crean al contabilizar la EM (perfil simulado)
});

// ----------------------------------------------------------------------
// Estado inicial (precondiciones del Excel)
// ----------------------------------------------------------------------
export function crearSistemaInicial() {
  const lote = (material, l, bloqueado, origen) => ({ material, lote: l, bloqueado, origen, creado: 'seed' });
  return {
    meta: {
      esquema: 1,
      descripcion: 'Estado inicial del sandbox según la hoja Precondiciones. DATOS FICTICIOS.',
      fuente: 'docs/Plan_E2E_MM_EWM_estandar_completo.xlsx',
      usuario: 'QA-TST',
      mandante: '100',
      sistema: 'SBX',
    },
    config: CONFIG_DEFECTO(),
    org: {
      sociedad: { 'SOC-TST': 'Sociedad de prueba' },
      orgCompras: { 'ORG-TST': { descripcion: 'Organización de compras de prueba', sociedad: 'SOC-TST', centros: ['CT01', 'CT02', 'CT03'] } },
      gruposCompras: { G01: 'Grupo de compras de prueba' },
      centros: {
        CT01: { nombre: 'Norte', sociedad: 'SOC-TST', almacenes: { A001: 'Almacén general' } },
        CT02: { nombre: 'Sur', sociedad: 'SOC-TST', almacenes: { A002: 'Almacén general' } },
        CT03: { nombre: 'Con EWM', sociedad: 'SOC-TST', almacenes: { EW03: 'Almacén IM vinculado al nº de almacén EWM EW03 (simplificación del sandbox)' }, ewm: 'EW03' },
      },
      tiposMaterial: { MAT1: 'Tipo de material de prueba' },
      gruposArticulos: { 'GRP-TST': 'Grupo de artículos de prueba (código ficticio: el Excel no define uno)' },
      sectores: { TST: 'Sector de prueba (código ficticio)' },
      clasesValoracion: { NUEVO: 'Clase de valoración de prueba' },
      unidades: { PI: 'Pieza' },
      perfilesSerie: { 'SER-TST': 'Perfil de nº de serie de prueba (ficticio)' },
      movimientos: ['101', '102', '122', '201', '301', '541', '542', '551', '701', '702'],
      moneda: 'ARS',
    },
    maestros: {
      materiales: {},
      lotes: {
        'MAT-TST-0002|LT-TST-01': lote('MAT-TST-0002', 'LT-TST-01', false, 'Precondición 8'),
        'MAT-TST-0002|LT-TST-99': lote('MAT-TST-0002', 'LT-TST-99', true, 'Precondición 8 (bloqueado)'),
        'MAT-TST-0001|LT-TST-01': lote('MAT-TST-0001', 'LT-TST-01', false, 'E2E-016: "según configuración" (perfil Serializado + Lote)'),
        'MAT-TST-0001|LT-TST-99': lote('MAT-TST-0001', 'LT-TST-99', true, 'E2E-019: lote bloqueado (perfil Serializado + Lote)'),
      },
      series: {},
      proveedores: {
        'PRV-TST-1001': { nombre: 'Proveedor principal (ficticio)', uso: 'Pedidos y contratos' },
        'PRV-TST-2002': { nombre: 'Proveedor de subcontratación (ficticio)', uso: 'Subcontratación' },
      },
      centrosCoste: { 'CC-TST-01': { sociedad: 'SOC-TST', descripcion: 'Centro de coste de prueba (desguace)' } },
      ewm: {
        EW03: {
          centro: 'CT03', almacenIM: 'EW03',
          ubicaciones: {
            'BIN-TST-01': 'Ubicación de prueba',
            'ZONA-EM': 'Zona de entrada de mercancías (ficticia del sandbox)',
            'ZONA-SM': 'Zona de salida de mercancías (ficticia del sandbox)',
          },
        },
      },
    },
    docs: { solped: {}, contratos: {}, pedidos: {}, material: {}, reservas: {}, entregasEntrantes: {}, entregasSalida: {}, tareasEWM: {}, inventario: {} },
    stock: [],
    ewmStock: [],
    rangos: { solped: 10000000, contrato: 4600000000, pedido: 4500000000, material: 4900000000, reserva: 1000, entregaEntrante: 180000000, entregaSalida: 80000000, tarea: 100000, inventario: 100000000 },
  };
}

// ----------------------------------------------------------------------
// Utilidades de resultado (mensajes tipo SAP: S/I/W/E)
// ----------------------------------------------------------------------
function R() { return { ok: true, mensajes: [], docs: [], datos: null }; }
const E = (r, t) => { r.mensajes.push({ tipo: 'E', texto: t }); r.ok = false; return r; };
const W = (r, t) => { r.mensajes.push({ tipo: 'W', texto: t }); return r; };
const S = (r, t) => { r.mensajes.push({ tipo: 'S', texto: t }); return r; };
const I = (r, t) => { r.mensajes.push({ tipo: 'I', texto: t }); return r; };
const hayE = (r) => r.mensajes.some((m) => m.tipo === 'E');
const DOC = (r, tipo, numero) => { r.docs.push({ tipo, numero }); };

// Devuelve true si hay que cortar (errores o advertencias sin confirmar).
function puerta(r, opts = {}) {
  if (hayE(r)) { r.ok = false; return true; }
  if (r.mensajes.some((m) => m.tipo === 'W') && !opts.confirmar) {
    r.ok = false;
    r.requiereConfirmacion = true;
    I(r, 'Hay advertencias. Presione otra vez Grabar/Contabilizar (equivale a Enter) para continuar.');
    return true;
  }
  if (opts.soloVerificar) { S(r, 'Verificación sin errores: el documento puede grabarse.'); r.verificado = true; return true; }
  return false;
}
const sig = (s, k) => { s.rangos[k] += 1; return String(s.rangos[k]); };
const num = (x) => { const n = Number(String(x ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const lista = (x) => (Array.isArray(x) ? x : String(x ?? '').split(/[\s,;]+/)).map(up).filter(Boolean);

export const material = (s, m) => s.maestros.materiales[up(m)];
export const esSerializado = (s, m) => !!material(s, m)?.perfilSerie;
export const esLote = (s, m) => !!material(s, m)?.gestionLotes;
const precio = (s, m) => material(s, m)?.vistas?.contabilidad?.precioEstandar || 0;
const almacenValido = (s, c, a) => !!s.org.centros[c]?.almacenes?.[a];
const esAlmacenEWM = (s, c, a) => !!s.org.centros[c]?.ewm && s.org.centros[c].ewm === a;

// ======================================================================
// DATOS MAESTROS — MM01 / MM02 / MM03
// ======================================================================
export const PLANTILLAS_MATERIAL = {
  serie_lote: { etiqueta: 'Serializado + Lote', perfilSerie: 'SER-TST', gestionLotes: true },
  solo_serie: { etiqueta: 'Solo serializado (sin lote)', perfilSerie: 'SER-TST', gestionLotes: false },
  solo_lote: { etiqueta: 'Solo lote (sin serie)', perfilSerie: '', gestionLotes: true },
  ninguno: { etiqueta: 'Sin serie ni lote', perfilSerie: '', gestionLotes: false },
};

export function mm01Inicial(s, { material: m, tipo }) {
  const r = R();
  m = up(m);
  if (!m) return E(r, 'Indique un número de material.');
  if (s.maestros.materiales[m]) return E(r, `El material ${m} ya existe (no se puede crear con un número existente).`);
  if (!s.org.tiposMaterial[up(tipo)]) return E(r, `El tipo de material ${up(tipo) || '(vacío)'} no está definido.`);
  return S(r, `Número ${m} libre. Seleccione vistas y complete los datos.`);
}

export function mm01Crear(s, d, opts = {}) {
  const r = R();
  const m = up(d.material);
  const ini = mm01Inicial(s, { material: m, tipo: d.tipo });
  if (!ini.ok) return ini;
  const falt = [];
  if (!String(d.descripcion ?? '').trim()) falt.push('Descripción');
  if (!up(d.umBase)) falt.push('Unidad de medida base');
  if (!up(d.grupoArticulos)) falt.push('Grupo de artículos');
  if (falt.length) E(r, `Rellene todos los campos obligatorios: ${falt.join(', ')}. No se grabó el material.`);
  if (up(d.umBase) && !s.org.unidades[up(d.umBase)]) E(r, `Unidad de medida ${up(d.umBase)} no definida.`);
  if (up(d.grupoArticulos) && !s.org.gruposArticulos[up(d.grupoArticulos)]) E(r, `Grupo de artículos ${up(d.grupoArticulos)} no definido.`);
  const v = d.vistas || {};
  if (v.compras) {
    if (!s.org.gruposCompras[up(v.compras.grupoCompras)]) E(r, `Vista Compras: grupo de compras ${up(v.compras.grupoCompras) || '(vacío)'} no válido.`);
  }
  if (v.contabilidad) {
    if (!s.org.clasesValoracion[up(v.contabilidad.claseValoracion)]) E(r, `Vista Contabilidad: clase de valoración ${up(v.contabilidad.claseValoracion) || '(vacía)'} no válida.`);
    const p = num(v.contabilidad.precioEstandar);
    if (!(p >= 0)) E(r, 'Vista Contabilidad: precio estándar inválido.');
  }
  if (v.almacen) {
    const c = up(v.almacen.centro), a = up(v.almacen.almacen);
    if (!s.org.centros[c]) E(r, `Vista Almacén: centro ${c || '(vacío)'} no existe.`);
    else if (!almacenValido(s, c, a)) E(r, `Vista Almacén: almacén ${a || '(vacío)'} no existe en el centro ${c}.`);
  }
  if (d.perfilSerie && !s.org.perfilesSerie[up(d.perfilSerie)]) E(r, `Perfil de nº de serie ${up(d.perfilSerie)} no definido.`);
  if (puerta(r, opts)) return r;
  const mat = {
    material: m, tipo: up(d.tipo), sector: up(d.sector) || 'TST', descripcion: String(d.descripcion).trim(),
    umBase: up(d.umBase), grupoArticulos: up(d.grupoArticulos),
    perfilSerie: up(d.perfilSerie), gestionLotes: !!d.gestionLotes,
    vistas: { basica: true },
    creado: hoy(), creadoPor: s.meta.usuario,
  };
  if (v.compras) mat.vistas.compras = { grupoCompras: up(v.compras.grupoCompras), umPedido: up(v.compras.umPedido) || mat.umBase };
  if (v.contabilidad) mat.vistas.contabilidad = { claseValoracion: up(v.contabilidad.claseValoracion), precioEstandar: num(v.contabilidad.precioEstandar) || 0, moneda: s.org.moneda };
  if (v.almacen) mat.vistas.almacen = { centro: up(v.almacen.centro), almacen: up(v.almacen.almacen) };
  s.maestros.materiales[m] = mat;
  DOC(r, 'Material', m);
  r.datos = mat;
  return S(r, `Material ${m} creado.`);
}

export function mm02Modificar(s, m, cambios, opts = {}) {
  const r = R();
  const mat = material(s, m);
  if (!mat) return E(r, `El material ${up(m)} no existe.`);
  const conStock = s.stock.some((x) => x.material === mat.material && x.cantidad > 0);
  if ('gestionLotes' in cambios && !!cambios.gestionLotes !== mat.gestionLotes && conStock) E(r, 'No se puede cambiar la gestión de lotes: el material tiene stock.');
  if ('perfilSerie' in cambios && up(cambios.perfilSerie) !== mat.perfilSerie && conStock) E(r, 'No se puede cambiar el perfil de nº de serie: el material tiene stock.');
  if ('perfilSerie' in cambios && cambios.perfilSerie && !s.org.perfilesSerie[up(cambios.perfilSerie)]) E(r, 'Perfil de nº de serie no definido.');
  if ('descripcion' in cambios && !String(cambios.descripcion).trim()) E(r, 'La descripción es obligatoria.');
  if (puerta(r, opts)) return r;
  if ('descripcion' in cambios) mat.descripcion = String(cambios.descripcion).trim();
  if ('gestionLotes' in cambios) mat.gestionLotes = !!cambios.gestionLotes;
  if ('perfilSerie' in cambios) mat.perfilSerie = up(cambios.perfilSerie);
  if ('precioEstandar' in cambios && mat.vistas.contabilidad) mat.vistas.contabilidad.precioEstandar = num(cambios.precioEstandar) || 0;
  DOC(r, 'Material', mat.material);
  return S(r, `Material ${mat.material} modificado.`);
}

export function mm03(s, m) {
  const r = R();
  const mat = material(s, m);
  if (!mat) return E(r, `El material ${up(m) || '(vacío)'} no existe.`);
  r.datos = mat;
  return S(r, `Material ${mat.material} visualizado: vistas ${['Básica', mat.vistas.compras && 'Compras', mat.vistas.contabilidad && 'Contabilidad', mat.vistas.almacen && 'Almacén'].filter(Boolean).join(', ')}.`);
}

// ======================================================================
// LOTES — MSC1N / MSC2N
// ======================================================================
export function msc1nCrear(s, { material: m, lote, bloqueado }, opts = {}) {
  const r = R();
  m = up(m); lote = up(lote);
  if (!material(s, m)) return E(r, `El material ${m || '(vacío)'} no existe.`);
  if (!esLote(s, m)) return E(r, `El material ${m} no está sujeto a gestión de lotes: no se pueden crear lotes.`);
  if (!lote) return E(r, 'Indique el número de lote.');
  if (s.maestros.lotes[`${m}|${lote}`]) return E(r, `El lote ${lote} ya existe para el material ${m}.`);
  if (puerta(r, opts)) return r;
  s.maestros.lotes[`${m}|${lote}`] = { material: m, lote, bloqueado: !!bloqueado, origen: 'MSC1N', creado: hoy() };
  DOC(r, 'Lote', `${m}/${lote}`);
  return S(r, `Lote ${lote} creado para el material ${m}.`);
}
export function msc2nModificar(s, { material: m, lote, bloqueado }, opts = {}) {
  const r = R();
  const l = s.maestros.lotes[`${up(m)}|${up(lote)}`];
  if (!l) return E(r, `El lote ${up(lote)} no existe para el material ${up(m)}.`);
  if (puerta(r, opts)) return r;
  l.bloqueado = !!bloqueado;
  DOC(r, 'Lote', `${l.material}/${l.lote}`);
  return S(r, `Lote ${l.lote} modificado: ${l.bloqueado ? 'bloqueado (restringido)' : 'no restringido'}.`);
}

// ======================================================================
// NÚMEROS DE SERIE — IQ01 / IQ03
// ======================================================================
export function iq01Crear(s, { material: m, series }, opts = {}) {
  const r = R();
  m = up(m);
  const sers = lista(series);
  if (!material(s, m)) return E(r, `El material ${m || '(vacío)'} no existe.`);
  if (!esSerializado(s, m)) return E(r, `El material ${m} no tiene perfil de número de serie.`);
  if (!sers.length) return E(r, 'Indique al menos un número de serie.');
  const dup = sers.filter((x, i) => sers.indexOf(x) !== i);
  if (dup.length) E(r, `Número de serie repetido en la entrada: ${dup.join(', ')}.`);
  for (const sn of sers) if (s.maestros.series[`${m}|${sn}`]) E(r, `El número de serie ${sn} ya existe para el material ${m}.`);
  if (puerta(r, opts)) return r;
  for (const sn of sers) {
    s.maestros.series[`${m}|${sn}`] = { material: m, serie: sn, estado: 'AVLB', centro: '', almacen: '', lote: '', especial: '', proveedor: '', ewm: null, creado: hoy(), historial: [{ fecha: hoy(), evento: 'Creada (IQ01)' }] };
    DOC(r, 'Nº de serie', `${m}/${sn}`);
  }
  return S(r, `Números de serie creados para ${m}: ${sers.join(', ')} (estado disponible).`);
}
export function iq03(s, { material: m, serie }) {
  const r = R();
  m = up(m);
  const sn = up(serie);
  r.datos = Object.values(s.maestros.series).filter((x) => (!m || x.material === m) && (!sn || x.serie === sn));
  return r.datos.length ? S(r, `${r.datos.length} número(s) de serie: ${r.datos.slice(0, 6).map((x) => `${x.serie} ${x.estado}`).join(', ')}${r.datos.length > 6 ? '…' : ''}.`) : I(r, 'No se encontraron números de serie con esos criterios.');
}
export function proponerSeries(s, m, n, excluir = []) {
  m = up(m);
  const base = m === 'MAT-TST-0004' ? 'SN-TRF-' : 'SN-TST-';
  const out = [];
  // primero series existentes disponibles (AVLB) no asignadas a entregas
  for (const x of Object.values(s.maestros.series)) {
    if (out.length >= n) break;
    if (x.material === m && x.estado === 'AVLB' && !x.entrega && !excluir.includes(x.serie)) out.push(x.serie);
  }
  let i = 1;
  while (out.length < n && i < 100000) {
    const sn = base + String(i).padStart(4, '0');
    if (!s.maestros.series[`${m}|${sn}`] && !out.includes(sn) && !excluir.includes(sn)) out.push(sn);
    i++;
  }
  return out;
}
export function seriesEn(s, m, loc) {
  return Object.values(s.maestros.series).filter((x) => x.material === up(m) && x.estado === 'ESTO' && x.centro === loc.centro &&
    (loc.especial === 'O' ? x.especial === 'O' && x.proveedor === loc.proveedor : x.especial === '' && x.almacen === loc.almacen) &&
    (!loc.lote || x.lote === loc.lote) && (!loc.ewmUbicacion || x.ewm?.ubicacion === loc.ewmUbicacion));
}

// ======================================================================
// COMPRAS — ME51N / ME54N / ME31K / ME21N / ME29N
// ======================================================================
export function me51nCrear(s, d, opts = {}) {
  const r = R();
  const it = d.item || {};
  const m = up(it.material);
  if (!d.clase) E(r, 'Indique la clase de documento.');
  if (!material(s, m)) E(r, `Posición 10: el material ${m || '(vacío)'} no existe.`);
  const q = num(it.cantidad);
  if (!(q > 0)) E(r, 'Posición 10: indique una cantidad mayor que cero.');
  const c = up(it.centro), a = up(it.almacen);
  if (!s.org.centros[c]) E(r, `Posición 10: centro ${c || '(vacío)'} no existe.`);
  else if (a && !almacenValido(s, c, a)) E(r, `Posición 10: almacén ${a} no existe en el centro ${c}.`);
  if (!it.fechaEntrega) E(r, 'Posición 10: indique la fecha de entrega.');
  const oc = up(it.orgCompras), gc = up(it.grupoCompras);
  if (!s.org.orgCompras[oc]) E(r, `Organización de compras ${oc || '(vacía)'} no válida.`);
  if (!s.org.gruposCompras[gc]) E(r, `Grupo de compras ${gc || '(vacío)'} no válido.`);
  const p = it.precio === '' || it.precio == null ? NaN : num(it.precio);
  if (!(p > 0)) {
    if (s.config.modoE2E009 === 'estricto') E(r, `Posición 10: falta el precio de valoración. [${ETIQUETA_SIM} E2E-009 · modo estricto: bloquea]`);
    else W(r, `Posición 10: no se indicó precio de valoración (valor 0,00 ${s.org.moneda}). [${ETIQUETA_SIM} E2E-009 · modo estándar: advierte]`);
  }
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'solped');
  const codigos = s.config.estrategiaSolPed === 'simple' ? ['01'] : ['01', '02'];
  const sp = {
    numero, clase: d.clase, creado: hoy(), creadoPor: s.meta.usuario,
    items: [{ pos: 10, material: m, cantidad: q, um: material(s, m).umBase, fechaEntrega: it.fechaEntrega, centro: c, almacen: a, precio: p > 0 ? p : 0, valor: (p > 0 ? p : 0) * q, orgCompras: oc, grupoCompras: gc, contrato: null }],
    liberacion: { estrategia: s.config.estrategiaSolPed === 'simple' ? 'S1 (simple, simulada)' : 'S2 (dos códigos, simulada)', codigos: Object.fromEntries(codigos.map((k) => [k, false])), indicador: 'X' },
  };
  s.docs.solped[numero] = sp;
  DOC(r, 'SolPed', numero);
  r.datos = sp;
  return S(r, `Creada la solicitud de pedido bajo el número ${numero}.`);
}

export const solpedLiberada = (sp) => sp?.liberacion?.indicador === '3';

export function me54nLiberar(s, numero, codigos, opts = {}) {
  const r = R();
  const sp = s.docs.solped[String(numero).trim()];
  if (!sp) return E(r, `La solicitud de pedido ${numero || '(vacía)'} no existe.`);
  if (solpedLiberada(sp)) return E(r, `La solicitud de pedido ${sp.numero} ya está liberada por completo.`);
  const pedir = (codigos || []).map(String);
  if (!pedir.length) return E(r, 'Marque al menos un código de liberación.');
  for (const k of pedir) if (!(k in sp.liberacion.codigos)) E(r, `Código de liberación ${k} no pertenece a la estrategia.`);
  if (puerta(r, opts)) return r;
  for (const k of pedir) sp.liberacion.codigos[k] = true;
  const todos = Object.values(sp.liberacion.codigos).every(Boolean);
  sp.liberacion.indicador = todos ? '3' : 'X';
  DOC(r, 'SolPed', sp.numero);
  r.datos = sp;
  return S(r, todos
    ? `Solicitud de pedido ${sp.numero} liberada: indicador de liberación 3 (liberación completa).`
    : `Solicitud de pedido ${sp.numero}: códigos ${pedir.join(', ')} liberados; quedan códigos pendientes.`);
}

export function me31kReferencia(s, numSolPed, opts = {}) {
  const r = R();
  const sp = s.docs.solped[String(numSolPed).trim()];
  if (!sp) return E(r, `La solicitud de pedido ${numSolPed || '(vacía)'} no existe.`);
  if (!solpedLiberada(sp)) {
    if (s.config.modoE2E012 === 'estricto') return E(r, `La solicitud de pedido ${sp.numero} no está liberada: no puede referenciarse. [${ETIQUETA_SIM} E2E-012 · modo estricto: impide]`);
    W(r, `La solicitud de pedido ${sp.numero} no está liberada. [${ETIQUETA_SIM} E2E-012 · modo estándar: advierte]`);
  }
  const libres = sp.items.filter((i) => !i.contrato);
  if (!libres.length) E(r, `Las posiciones de la SolPed ${sp.numero} ya fueron referenciadas.`);
  if (puerta(r, opts)) { r.datos = sp; return r; }
  r.datos = { solped: sp.numero, posiciones: libres };
  return S(r, `Lista de selección: ${libres.length} posición(es) de la SolPed ${sp.numero}.`);
}

export function me31kCrear(s, d, opts = {}) {
  const r = R();
  if (up(d.clase) !== 'CPRO') E(r, `Clase de contrato ${up(d.clase) || '(vacía)'} no definida en el sandbox (use CPRO).`);
  if (!s.maestros.proveedores[up(d.proveedor)]) E(r, `El proveedor ${up(d.proveedor) || '(vacío)'} no existe.`);
  if (!s.org.orgCompras[up(d.orgCompras)]) E(r, 'Organización de compras no válida.');
  if (!s.org.gruposCompras[up(d.grupoCompras)]) E(r, 'Grupo de compras no válido.');
  if (!d.validoHasta) E(r, 'Indique el fin del período de validez.');
  const items = d.items || [];
  if (!items.length) E(r, 'El contrato no tiene posiciones.');
  let sp = null;
  if (d.refSolPed) {
    const ref = me31kReferencia(s, d.refSolPed, { confirmar: true });
    if (hayE(ref)) ref.mensajes.filter((m) => m.tipo === 'E').forEach((m) => E(r, m.texto));
    else ref.mensajes.filter((m) => m.tipo === 'W').forEach((m) => W(r, m.texto));
    sp = s.docs.solped[String(d.refSolPed).trim()];
  }
  items.forEach((it, i) => {
    if (!material(s, it.material)) E(r, `Posición ${(i + 1) * 10}: material ${up(it.material)} no existe.`);
    if (!(num(it.cantidadPrevista) > 0)) E(r, `Posición ${(i + 1) * 10}: cantidad prevista inválida.`);
    if (!(num(it.precioNeto) > 0)) E(r, `Posición ${(i + 1) * 10}: indique el precio neto.`);
    if (!it.condicion) E(r, `Posición ${(i + 1) * 10}: indique la condición de precio.`);
  });
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'contrato');
  const ct = {
    numero, clase: 'CPRO', proveedor: up(d.proveedor), orgCompras: up(d.orgCompras), grupoCompras: up(d.grupoCompras),
    validoDesde: d.validoDesde || hoy(), validoHasta: d.validoHasta, refSolPed: sp ? sp.numero : null, creado: hoy(),
    items: items.map((it, i) => ({
      pos: (i + 1) * 10, material: up(it.material), cantidadPrevista: num(it.cantidadPrevista), precioNeto: num(it.precioNeto),
      condicion: it.condicion, centro: up(it.centro), almacen: up(it.almacen), solped: sp ? sp.numero : null, posSolPed: it.posSolPed || null, pedido: 0,
    })),
  };
  s.docs.contratos[numero] = ct;
  if (sp) ct.items.forEach((it) => { const p = sp.items.find((x) => x.pos === Number(it.posSolPed)); if (p) p.contrato = numero; });
  DOC(r, 'Contrato', numero);
  r.datos = ct;
  return S(r, `Contrato creado bajo el número ${numero}.`);
}

export function me21nPropuesta(s, numContrato) {
  const r = R();
  const ct = s.docs.contratos[String(numContrato).trim()];
  if (!ct) return E(r, `El contrato ${numContrato || '(vacío)'} no existe.`);
  r.datos = {
    contrato: ct.numero, proveedor: ct.proveedor, orgCompras: ct.orgCompras, grupoCompras: ct.grupoCompras,
    items: ct.items.map((it) => ({ posContrato: it.pos, material: it.material, cantidad: Math.max(it.cantidadPrevista - it.pedido, 0), precio: it.precioNeto, centro: it.centro, almacen: it.almacen, fechaEntrega: fechaMas(7) })),
  };
  return S(r, `Datos tomados del contrato ${ct.numero} (proveedor, organización, precio y cantidad).`);
}

export function me21nCrear(s, d, opts = {}) {
  const r = R();
  const ct = d.contrato ? s.docs.contratos[String(d.contrato).trim()] : null;
  if (d.contrato && !ct) E(r, `El contrato ${d.contrato} no existe.`);
  if (!s.maestros.proveedores[up(d.proveedor)]) E(r, `El proveedor ${up(d.proveedor) || '(vacío)'} no existe.`);
  const items = d.items || [];
  if (!items.length) E(r, 'El pedido no tiene posiciones.');
  items.forEach((it, i) => {
    const pos = (i + 1) * 10;
    const q = num(it.cantidad);
    if (!(q > 0)) E(r, `Posición ${pos}: cantidad inválida (${it.cantidad === '' ? 'vacía' : fmtQ(q)}). Indique una cantidad mayor que cero.`);
    if (!material(s, it.material)) E(r, `Posición ${pos}: material ${up(it.material)} no existe.`);
    if (!(num(it.precio) > 0)) E(r, `Posición ${pos}: indique el precio neto.`);
    if (!almacenValido(s, up(it.centro), up(it.almacen))) E(r, `Posición ${pos}: centro/almacén ${up(it.centro)}/${up(it.almacen)} no válido.`);
    if (ct && q > 0) {
      const ci = ct.items.find((x) => x.pos === Number(it.posContrato));
      if (ci && ci.pedido + q > ci.cantidadPrevista) W(r, `Posición ${pos}: se supera la cantidad prevista del contrato (${fmtQ(ci.cantidadPrevista)}).`);
    }
  });
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'pedido');
  const conLib = !!s.config.pedidoConLiberacion;
  const po = {
    numero, clase: 'Pedido general', proveedor: up(d.proveedor), orgCompras: up(d.orgCompras || ct?.orgCompras), grupoCompras: up(d.grupoCompras || ct?.grupoCompras),
    contrato: ct?.numero || null, creado: hoy(), estado: conLib ? 'Bloqueado (pendiente de liberación)' : 'Activo', liberado: !conLib, requiereLiberacion: conLib,
    items: items.map((it, i) => ({ pos: (i + 1) * 10, material: up(it.material), cantidad: num(it.cantidad), precio: num(it.precio), centro: up(it.centro), almacen: up(it.almacen), fechaEntrega: it.fechaEntrega || fechaMas(7), posContrato: it.posContrato ? Number(it.posContrato) : null, recibido: 0, enEntrega: 0 })),
  };
  s.docs.pedidos[numero] = po;
  if (ct) po.items.forEach((it) => { const ci = ct.items.find((x) => x.pos === it.posContrato); if (ci) ci.pedido += it.cantidad; });
  DOC(r, 'Pedido', numero);
  r.datos = po;
  S(r, `Pedido general creado bajo el número ${numero}.`);
  if (conLib) I(r, `El pedido requiere liberación (ME29N). [${ETIQUETA_SIM}: estrategia de pedido activa]`);
  return r;
}

export function me29nLiberar(s, numero, opts = {}) {
  const r = R();
  const po = s.docs.pedidos[String(numero).trim()];
  if (!po) return E(r, `El pedido ${numero || '(vacío)'} no existe.`);
  if (!po.requiereLiberacion) { r.datos = po; return I(r, `El pedido ${po.numero} no está sujeto a estrategia de liberación: estado Activo.`); }
  if (po.liberado) return E(r, `El pedido ${po.numero} ya está liberado.`);
  if (puerta(r, opts)) return r;
  po.liberado = true;
  po.estado = 'Activo';
  DOC(r, 'Pedido', po.numero);
  r.datos = po;
  return S(r, `Pedido ${po.numero} liberado. Estado: Activo.`);
}

// ======================================================================
// STOCK — núcleo de contabilización de movimientos
// ======================================================================
const claveStock = (x) => [x.material, x.centro, x.almacen || '', x.lote || '', x.especial || '', x.proveedor || ''].join('|');
export function cantidadStock(s, loc) {
  return s.stock.filter((x) => claveStock(x) === claveStock(loc)).reduce((a, x) => a + x.cantidad, 0);
}
function sumarStock(s, loc, delta) {
  const k = claveStock(loc);
  let rec = s.stock.find((x) => claveStock(x) === k);
  if (!rec) { rec = { material: loc.material, centro: loc.centro, almacen: loc.almacen || '', lote: loc.lote || '', especial: loc.especial || '', proveedor: loc.proveedor || '', cantidad: 0 }; s.stock.push(rec); }
  rec.cantidad = Math.round((rec.cantidad + delta) * 1000) / 1000;
  if (rec.cantidad === 0) s.stock.splice(s.stock.indexOf(rec), 1);
}

function componentes(l) {
  const o = { material: l.material, centro: l.centro, almacen: l.almacen, lote: l.lote || '', especial: '', proveedor: '' };
  const d = { material: l.material, centro: l.centroDest, almacen: l.almacenDest, lote: l.lote || '', especial: '', proveedor: '' };
  const O = { material: l.material, centro: l.centro, almacen: '', lote: l.lote || '', especial: 'O', proveedor: l.proveedor };
  switch (String(l.mov)) {
    case '101': case '701': return { ent: o, serieAntes: 'AVLB', serieDespues: 'ESTO' };
    case '123': case '202': case '552': case '602': return { ent: o, serieAntes: 'EDEL', serieDespues: 'ESTO' };
    case '102': case '702': return { sal: o, serieDespues: 'AVLB' };
    case '122': case '201': case '551': case '601': return { sal: o, serieDespues: 'EDEL' };
    case '301': case '302': return { sal: o, ent: d, serieDespues: 'ESTO' };
    case '541': return { sal: o, ent: O, serieDespues: 'ESTO' };
    case '542': return { sal: O, ent: o, serieDespues: 'ESTO' };
    default: return null;
  }
}
const locTxt = (l) => (l.especial === 'O' ? `${l.centro} / stock de subcontratación de ${l.proveedor}` : `${l.centro}/${l.almacen}`);

// Valida una lista de líneas de movimiento (mutando lote derivado) y acumula mensajes en r
function validarLineas(s, lineas, r, { permitirEWM = false } = {}) {
  const demanda = {};
  for (const l of lineas) {
    const pos = `Pos. ${l.pos || 1}`;
    l.material = up(l.material); l.centro = up(l.centro); l.almacen = up(l.almacen); l.lote = up(l.lote);
    l.centroDest = up(l.centroDest); l.almacenDest = up(l.almacenDest); l.proveedor = up(l.proveedor);
    l.series = lista(l.series);
    const mat = material(s, l.material);
    if (!mat) { E(r, `${pos}: el material ${l.material || '(vacío)'} no existe.`); continue; }
    const q = num(l.cantidad);
    l.cantidad = q;
    if (!(q > 0)) { E(r, `${pos}: indique una cantidad mayor que cero.`); continue; }
    const comp = componentes(l);
    if (!comp) { E(r, `${pos}: clase de movimiento ${l.mov} no soportada en el sandbox.`); continue; }
    if (!s.org.centros[l.centro]) { E(r, `${pos}: centro ${l.centro || '(vacío)'} no existe.`); continue; }
    if (!(comp.sal?.especial === 'O' && !l.almacen) && !almacenValido(s, l.centro, l.almacen)) { E(r, `${pos}: almacén ${l.almacen || '(vacío)'} no existe en el centro ${l.centro}.`); continue; }
    if (['301', '302'].includes(String(l.mov))) {
      if (!almacenValido(s, l.centroDest, l.almacenDest)) { E(r, `${pos}: centro/almacén receptor ${l.centroDest || '?'}/${l.almacenDest || '?'} no válido.`); continue; }
      if (l.centroDest === l.centro && l.almacenDest === l.almacen) { E(r, `${pos}: origen y destino son iguales.`); continue; }
    }
    if (!permitirEWM && (esAlmacenEWM(s, l.centro, l.almacen) || esAlmacenEWM(s, l.centroDest, l.almacenDest))) {
      E(r, `${pos}: el almacén ${l.centro}/${l.almacen || l.almacenDest} está gestionado por EWM: use las transacciones EWM. [${ETIQUETA_SIM}]`); continue;
    }
    if (['541', '542'].includes(String(l.mov)) && !s.maestros.proveedores[l.proveedor]) { E(r, `${pos}: indique un proveedor válido (subcontratación).`); continue; }

    // --- Lote derivado de las series (ayuda del simulador)
    if (mat.gestionLotes && mat.perfilSerie && !l.lote && comp.sal && l.series.length) {
      const lotes = [...new Set(l.series.map((sn) => s.maestros.series[`${l.material}|${sn}`]?.lote).filter(Boolean))];
      if (lotes.length === 1) { l.lote = lotes[0]; I(r, `${pos}: lote ${l.lote} tomado de los números de serie (ayuda del simulador).`); }
    }

    // --- Disponibilidad (stock): primero, como el control de déficit
    if (comp.sal && (!mat.gestionLotes || l.lote)) {
      const lo = { ...comp.sal, lote: l.lote };
      const k = claveStock(lo);
      demanda[k] = (demanda[k] || 0) + q;
      const disp = cantidadStock(s, lo);
      if (demanda[k] > disp) E(r, `${pos}: stock insuficiente. Déficit de ${fmtQ(demanda[k] - disp)} ${mat.umBase} de ${l.material} en ${locTxt(lo)}${l.lote ? ` lote ${l.lote}` : ''} (disponible: ${fmtQ(disp)}).`);
    }

    // --- Números de serie
    if (mat.perfilSerie) {
      if (!Number.isInteger(q)) E(r, `${pos}: material serializado: la cantidad debe ser entera.`);
      if (l.series.length !== q) E(r, `${pos}: material serializado: indique ${fmtQ(q)} número(s) de serie (indicados: ${l.series.length}).`);
      const dup = l.series.filter((x, i) => l.series.indexOf(x) !== i);
      if (dup.length) E(r, `${pos}: número de serie repetido: ${dup.join(', ')}.`);
      for (const sn of l.series) {
        const ser = s.maestros.series[`${l.material}|${sn}`];
        if (comp.sal) {
          const lo = { ...comp.sal, lote: l.lote };
          if (!ser) { E(r, `${pos}: el número de serie ${sn} no existe para el material ${l.material}.`); continue; }
          if (ser.estado !== 'ESTO') { E(r, `${pos}: número de serie ${sn} no disponible (estado ${ESTADO_SERIE[ser.estado]}).`); continue; }
          if (ser.ewm && !permitirEWM) { E(r, `${pos}: número de serie ${sn} está en un almacén EWM.`); continue; }
          const enOrigen = ser.centro === lo.centro && (lo.especial === 'O' ? ser.especial === 'O' && ser.proveedor === lo.proveedor : ser.especial === '' && ser.almacen === lo.almacen);
          if (!enOrigen) { E(r, `${pos}: número de serie ${sn} no disponible en origen ${locTxt(lo)} (ubicación actual: ${locTxt(ser)}).`); continue; }
          if (l.lote && ser.lote && ser.lote !== l.lote) E(r, `${pos}: número de serie ${sn} pertenece al lote ${ser.lote}, no al ${l.lote}.`);
        } else {
          if (!ser) {
            if (s.config.seriesAutoEnEM && ['101', '701'].includes(String(l.mov))) I(r, `${pos}: el número de serie ${sn} se creará al contabilizar (perfil de serie con creación automática). [${ETIQUETA_SIM}]`);
            else E(r, `${pos}: el número de serie ${sn} no existe para el material ${l.material}.`);
            continue;
          }
          if (ser.estado !== comp.serieAntes) { E(r, `${pos}: número de serie ${sn} no disponible: estado ${ESTADO_SERIE[ser.estado]}${ser.centro ? ` en ${locTxt(ser)}` : ''}.`); continue; }
          if (ser.entrega && String(l.mov) === '101' && !l.entrega) E(r, `${pos}: número de serie ${sn} está asignado a la entrega entrante ${ser.entrega}.`);
        }
      }
    } else if (l.series.length) {
      E(r, `${pos}: el material ${l.material} no tiene perfil de número de serie.`);
    }

    // --- Lotes
    if (mat.gestionLotes) {
      if (!l.lote) E(r, `${pos}: el material ${l.material} está sujeto a gestión de lotes: indique un lote.`);
      else {
        const lt = s.maestros.lotes[`${l.material}|${l.lote}`];
        if (!lt) E(r, `${pos}: el lote ${l.lote} no existe para el material ${l.material}.`);
        else if (lt.bloqueado && ['101', '701'].includes(String(l.mov))) E(r, `${pos}: el lote ${l.lote} está bloqueado: movimiento no permitido.`);
      }
    } else if (l.lote) {
      E(r, `${pos}: el material ${l.material} no está sujeto a gestión de lotes.`);
    }

  }
}

function aplicarLinea(s, l, doc) {
  const comp = componentes(l);
  if (comp.sal) sumarStock(s, { ...comp.sal, lote: l.lote }, -l.cantidad);
  if (comp.ent) sumarStock(s, { ...comp.ent, lote: l.lote }, l.cantidad);
  for (const sn of l.series || []) {
    const k = `${l.material}|${sn}`;
    if (!s.maestros.series[k]) s.maestros.series[k] = { material: l.material, serie: sn, estado: 'AVLB', centro: '', almacen: '', lote: '', especial: '', proveedor: '', ewm: null, creado: hoy(), historial: [{ fecha: hoy(), evento: `Creada automáticamente en ${doc}` }] };
    const ser = s.maestros.series[k];
    ser.estado = comp.serieDespues;
    const dest = comp.ent;
    if (dest) Object.assign(ser, { centro: dest.centro, almacen: dest.almacen || '', lote: l.lote || '', especial: dest.especial || '', proveedor: dest.proveedor || '' });
    else Object.assign(ser, { centro: '', almacen: '', especial: '', proveedor: '', lote: l.lote || ser.lote });
    if (!l.ewm) ser.ewm = null;
    delete ser.entrega;
    ser.historial.push({ fecha: hoy(), evento: `Mov. ${l.mov} ${MOV_TXT[l.mov] || ''} · doc. ${doc}`, estado: ser.estado });
  }
}

function crearDocMaterial(s, tcode, cab, lineas, r) {
  const numero = sig(s, 'material');
  const anio = hoy().slice(0, 4);
  const doc = {
    numero, anio, fecha: hoy(), tcode, usuario: s.meta.usuario, texto: cab.texto || '', referencia: cab.referencia || '',
    anuladoPor: null, anulaA: cab.anulaA || null,
    items: lineas.map((l, i) => ({
      pos: i + 1, mov: String(l.mov), txtMov: MOV_TXT[l.mov] || '', material: l.material, centro: l.centro, almacen: l.almacen || '', lote: l.lote || '',
      cantidad: l.cantidad, um: material(s, l.material).umBase, importe: Math.round(l.cantidad * precio(s, l.material) * 100) / 100, moneda: s.org.moneda,
      series: l.series || [], centroDest: l.centroDest || '', almacenDest: l.almacenDest || '', proveedor: l.proveedor || '', ceco: l.ceco || '',
      pedido: l.pedido || '', posPedido: l.posPedido || '', reserva: l.reserva || '', posReserva: l.posReserva || '', entrega: l.entrega || '', docInventario: l.docInventario || '', ewm: l.ewm || null,
    })),
  };
  s.docs.material[numero] = doc;
  for (const l of lineas) {
    aplicarLinea(s, l, numero);
    const mv = String(l.mov);
    if (l.pedido) {
      const pi = s.docs.pedidos[l.pedido]?.items.find((x) => x.pos === Number(l.posPedido));
      if (pi) pi.recibido += ['101', '123'].includes(mv) ? l.cantidad : ['102', '122'].includes(mv) ? -l.cantidad : 0;
    }
    if (l.reserva) {
      const ri = s.docs.reservas[l.reserva]?.items.find((x) => x.pos === Number(l.posReserva));
      if (ri) { ri.retirada += mv === '302' ? -l.cantidad : l.cantidad; ri.final = ri.retirada >= ri.cantidad; }
    }
  }
  DOC(r, 'Documento de material', numero);
  r.datos = doc;
  return doc;
}

// ======================================================================
// MIGO / MB1B
// ======================================================================
export const MIGO_ACCIONES = {
  A01: { txt: 'Entrada de mercancías', movs: ['101', '542'] },
  A02: { txt: 'Devolución', movs: ['122'] },
  A07: { txt: 'Salida de mercancías', movs: ['201', '551', '541'] },
  A08: { txt: 'Traspaso', movs: ['301'] },
};

export function migoPedido(s, numero) {
  const r = R();
  const po = s.docs.pedidos[String(numero).trim()];
  if (!po) return E(r, `El pedido ${numero || '(vacío)'} no existe.`);
  r.datos = po;
  if (po.requiereLiberacion && !po.liberado) { W(r, `El pedido ${po.numero} no está liberado: no podrá contabilizarse (ME29N).`); return I(r, `Pedido ${po.numero} recuperado.`); }
  return S(r, `Pedido ${po.numero} recuperado (${po.items.length} posición/es).`);
}

export function migoContabilizar(s, d, opts = {}) {
  const r = R();
  const tcode = opts.tcode || 'MIGO';
  const mov = String(d.mov || '').trim();
  const acc = MIGO_ACCIONES[d.accion];
  if (tcode === 'MIGO' && (!acc || !acc.movs.includes(mov))) return E(r, `La clase de movimiento ${mov || '(vacía)'} no es válida para la acción ${acc?.txt || d.accion}.`);
  if (!s.org.movimientos.includes(mov)) return E(r, `Clase de movimiento ${mov} no disponible en el sandbox.`);
  const it = { ...(d.item || {}) };
  const l = { mov, ...it, pos: 1 };
  let controlCantidad = null;

  if (['101', '122'].includes(mov)) {
    const po = s.docs.pedidos[String(d.pedido || '').trim()];
    if (!po) return E(r, `Indique un pedido existente (referencia Pedido). Pedido: ${d.pedido || '(vacío)'}.`);
    if (po.requiereLiberacion && !po.liberado) return E(r, `El pedido ${po.numero} no está liberado: no se puede contabilizar.`);
    const pi = po.items.find((x) => x.pos === Number(it.posPedido || 10));
    if (!pi) return E(r, `Posición ${it.posPedido} no existe en el pedido ${po.numero}.`);
    Object.assign(l, { pedido: po.numero, posPedido: pi.pos, material: pi.material, centro: it.centro || pi.centro, almacen: it.almacen || pi.almacen });
    controlCantidad = () => {
      const q = num(it.cantidad);
      if (mov === '101' && q > 0) {
        const abierta = pi.cantidad - pi.recibido - (pi.enEntrega || 0);
        if (q > abierta) {
          const tol = Number(s.config.toleranciaExcesoEM) || 0;
          const limite = pi.cantidad * (1 + tol / 100) - pi.recibido - (pi.enEntrega || 0);
          const txt = `Cantidad del pedido superada en ${fmtQ(q - abierta)} ${material(s, pi.material)?.umBase || ''} (pedido ${fmtQ(pi.cantidad)}, ya recibido ${fmtQ(pi.recibido)}, tolerancia ${fmtQ(tol)} %).`;
          if (s.config.modoE2E018 === 'estricto' && q > limite + 1e-9) E(r, `${txt} [${ETIQUETA_SIM} E2E-018 · modo estricto: bloquea fuera de tolerancia]`);
          else W(r, `${txt} [${ETIQUETA_SIM} E2E-018 · modo ${s.config.modoE2E018 === 'estricto' ? 'estricto: dentro de tolerancia, advierte' : 'estándar: advierte'}]`);
        }
      }
      if (mov === '122' && q > pi.recibido) E(r, `No se puede devolver ${fmtQ(q)}: cantidad recibida del pedido ${fmtQ(pi.recibido)}.`);
    };
  }
  if (['201', '551'].includes(mov)) {
    if (!s.maestros.centrosCoste[up(d.ceco)]) E(r, `Indique un centro de coste válido (imputación). Centro de coste: ${up(d.ceco) || '(vacío)'}.`);
    l.ceco = up(d.ceco);
  }
  if (['541', '542'].includes(mov)) l.proveedor = up(d.proveedor);
  if (mov === '301' && d.reserva) {
    const res = s.docs.reservas[String(d.reserva).trim()];
    const ri = res?.items.find((x) => x.pos === Number(d.posReserva || 1));
    if (!res || !ri) E(r, `La reserva ${d.reserva} / posición ${d.posReserva || 1} no existe.`);
    else {
      if (ri.final) E(r, `La reserva ${res.numero} posición ${ri.pos} ya tiene retiro final.`);
      if (up(it.material) !== ri.material) E(r, 'El material no coincide con la reserva.');
      l.reserva = res.numero; l.posReserva = ri.pos;
    }
  }
  validarLineas(s, [l], r);
  if (controlCantidad) controlCantidad();
  if (puerta(r, opts)) return r;
  const doc = crearDocMaterial(s, tcode, { texto: d.texto, referencia: l.pedido ? `Pedido ${l.pedido}` : l.reserva ? `Reserva ${l.reserva}` : '' }, [l], r);
  S(r, `Documento de material ${doc.numero} contabilizado (mov. ${mov} – ${MOV_TXT[mov]}).`);
  return r;
}

export function mb1bContabilizar(s, d, opts = {}) {
  return migoContabilizar(s, { ...d, accion: 'A08', mov: d.mov || '301' }, { ...opts, tcode: 'MB1B' });
}

// ======================================================================
// MBST — Anulación de documento de material
// ======================================================================
export function mbstAnular(s, { numero, anio }, opts = {}) {
  const r = R();
  const doc = s.docs.material[String(numero || '').trim()];
  if (!doc || (anio && String(anio) !== doc.anio)) return E(r, `El documento de material ${numero || '(vacío)'}${anio ? '/' + anio : ''} no existe.`);
  if (doc.anuladoPor) return E(r, `El documento de material ${doc.numero} ya fue anulado (documento de anulación ${doc.anuladoPor}).`);
  if (doc.anulaA) return E(r, `El documento ${doc.numero} es un documento de anulación y no puede anularse.`);
  if (doc.items.some((i) => i.ewm || i.mov === '601')) return E(r, `El documento ${doc.numero} proviene de EWM/entregas: anule desde la entrega (no simulado). [${ETIQUETA_SIM}]`);
  const lineas = doc.items.map((i, k) => {
    const inv = MOV_INVERSO[i.mov];
    const base = { pos: k + 1, mov: inv, material: i.material, centro: i.centro, almacen: i.almacen, lote: i.lote, cantidad: i.cantidad, series: [...i.series], proveedor: i.proveedor, ceco: i.ceco, pedido: i.pedido, posPedido: i.posPedido, reserva: i.reserva, posReserva: i.posReserva };
    if (i.mov === '301') Object.assign(base, { centro: i.centroDest, almacen: i.almacenDest, centroDest: i.centro, almacenDest: i.almacen });
    return base;
  });
  if (lineas.some((l) => !l.mov)) return E(r, 'El documento contiene movimientos no anulables en el sandbox.');
  validarLineas(s, lineas, r);
  if (puerta(r, opts)) return r;
  const nuevo = crearDocMaterial(s, 'MBST', { texto: `Anulación del doc. ${doc.numero}`, referencia: `Doc. ${doc.numero}/${doc.anio}`, anulaA: doc.numero }, lineas, r);
  doc.anuladoPor = nuevo.numero;
  return S(r, `Documento ${doc.numero} anulado. Documento de anulación ${nuevo.numero} contabilizado (mov. ${lineas.map((l) => l.mov).join(', ')}).`);
}

// ======================================================================
// Consultas: MB51 / MMBE / MB52
// ======================================================================
export function mb51(s, f = {}) {
  const out = [];
  for (const d of Object.values(s.docs.material)) {
    for (const i of d.items) {
      if (f.material && i.material !== up(f.material)) continue;
      if (f.centro && i.centro !== up(f.centro) && i.centroDest !== up(f.centro)) continue;
      if (f.mov && i.mov !== String(f.mov)) continue;
      if (f.documento && d.numero !== String(f.documento).trim()) continue;
      out.push({ documento: d.numero, anio: d.anio, fecha: d.fecha, tcode: d.tcode, anuladoPor: d.anuladoPor || '', anulaA: d.anulaA || '', ...i });
    }
  }
  return out.sort((a, b) => b.documento.localeCompare(a.documento) || a.pos - b.pos);
}

export function reservado(s, m, centro, almacen) {
  let q = 0;
  for (const res of Object.values(s.docs.reservas)) {
    if (res.centro !== centro || (almacen && res.almacen !== almacen)) continue;
    for (const it of res.items) if (it.material === m && !it.final) q += Math.max(it.cantidad - it.retirada, 0);
  }
  return q;
}

export function mmbe(s, { material: m, centro }) {
  const r = R();
  m = up(m);
  const mat = material(s, m);
  if (!mat) return E(r, `El material ${m || '(vacío)'} no existe.`);
  const centros = {};
  for (const c of Object.keys(s.org.centros)) {
    if (centro && up(centro) !== c) continue;
    const almacenes = Object.keys(s.org.centros[c].almacenes).map((a) => {
      const recs = s.stock.filter((x) => x.material === m && x.centro === c && x.almacen === a && !x.especial);
      return { almacen: a, libre: recs.reduce((t, x) => t + x.cantidad, 0), reservado: reservado(s, m, c, a), lotes: recs.filter((x) => x.lote).map((x) => ({ lote: x.lote, libre: x.cantidad, bloqueado: !!s.maestros.lotes[`${m}|${x.lote}`]?.bloqueado })) };
    });
    const subcontratacion = s.stock.filter((x) => x.material === m && x.centro === c && x.especial === 'O').map((x) => ({ proveedor: x.proveedor, lote: x.lote, cantidad: x.cantidad }));
    const libre = almacenes.reduce((t, a) => t + a.libre, 0);
    centros[c] = { nombre: s.org.centros[c].nombre, libre, almacenes, subcontratacion, subcontratacionTotal: subcontratacion.reduce((t, x) => t + x.cantidad, 0) };
  }
  r.datos = { material: m, descripcion: mat.descripcion, um: mat.umBase, centros, total: Object.values(centros).reduce((t, c) => t + c.libre, 0) };
  return S(r, `Resumen de stock de ${m}: ${fmtQ(r.datos.total)} ${mat.umBase} en libre utilización${Object.values(centros).some((c) => c.subcontratacionTotal) ? `, ${fmtQ(Object.values(centros).reduce((t, c) => t + c.subcontratacionTotal, 0))} en subcontratación` : ''}.`);
}

export function mb52(s, { material: m, centro } = {}) {
  return s.stock.filter((x) => (!m || x.material === up(m)) && (!centro || x.centro === up(centro)))
    .map((x) => ({ ...x, valor: x.cantidad * precio(s, x.material) }));
}

// ======================================================================
// RESERVAS — MB21 / MB23
// ======================================================================
export function mb21Crear(s, d, opts = {}) {
  const r = R();
  const mov = String(d.mov || '').trim();
  if (!['201', '301'].includes(mov)) E(r, `Clase de movimiento ${mov || '(vacía)'} no soportada para reservas en el sandbox (use 301 o 201).`);
  const c = up(d.centro), a = up(d.almacen);
  if (!almacenValido(s, c, a)) E(r, `Centro/almacén emisor ${c || '?'}/${a || '?'} no válido.`);
  if (mov === '301' && !almacenValido(s, up(d.centroReceptor), up(d.almacenReceptor))) E(r, `Centro/almacén receptor ${up(d.centroReceptor) || '?'}/${up(d.almacenReceptor) || '?'} no válido.`);
  if (mov === '301' && up(d.centroReceptor) === c) E(r, 'Para el mov. 301 el centro receptor debe ser distinto del emisor.');
  if (mov === '201' && !s.maestros.centrosCoste[up(d.ceco)]) E(r, 'Indique un centro de coste válido.');
  if (!d.fechaNecesidad) E(r, 'Indique la fecha de necesidad.');
  const items = d.items || [];
  if (!items.length) E(r, 'La reserva no tiene posiciones.');
  items.forEach((it, i) => {
    if (!material(s, it.material)) E(r, `Posición ${i + 1}: material ${up(it.material) || '(vacío)'} no existe.`);
    if (!(num(it.cantidad) > 0)) E(r, `Posición ${i + 1}: cantidad inválida. Indique una cantidad mayor que cero.`);
    if (it.lote && !s.maestros.lotes[`${up(it.material)}|${up(it.lote)}`]) E(r, `Posición ${i + 1}: lote ${up(it.lote)} no existe.`);
  });
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'reserva');
  const res = {
    numero, mov, fechaNecesidad: d.fechaNecesidad, centro: c, almacen: a, centroReceptor: up(d.centroReceptor), almacenReceptor: up(d.almacenReceptor), ceco: up(d.ceco), creado: hoy(),
    items: items.map((it, i) => ({ pos: i + 1, material: up(it.material), cantidad: num(it.cantidad), lote: up(it.lote), retirada: 0, final: false })),
  };
  s.docs.reservas[numero] = res;
  DOC(r, 'Reserva', numero);
  r.datos = res;
  return S(r, `Reserva ${numero} creada (mov. ${mov}).`);
}

// ======================================================================
// INVENTARIO — MI01 / MI04 / MI07
// ======================================================================
export function mi01Crear(s, { centro, almacen, material: m }, opts = {}) {
  const r = R();
  const c = up(centro), a = up(almacen);
  m = up(m);
  if (!almacenValido(s, c, a)) E(r, `Centro/almacén ${c || '?'}/${a || '?'} no válido.`);
  if (esAlmacenEWM(s, c, a)) E(r, 'Almacén gestionado por EWM: el inventario se hace en EWM (no simulado).');
  const mat = material(s, m);
  if (!mat) E(r, `El material ${m || '(vacío)'} no existe.`);
  if (puerta(r, opts)) return r;
  let items;
  if (mat.gestionLotes) {
    const lotes = s.stock.filter((x) => x.material === m && x.centro === c && x.almacen === a && !x.especial).map((x) => x.lote);
    items = (lotes.length ? lotes : ['']).map((l) => ({ lote: l }));
    if (!lotes.length) W(r, 'El material no tiene stock en lotes en ese almacén.');
  } else items = [{ lote: '' }];
  const numero = sig(s, 'inventario');
  const doc = {
    numero, centro: c, almacen: a, fecha: hoy(), estado: 'Creado', docMaterial: null,
    items: items.map((x, i) => ({ pos: i + 1, material: m, lote: x.lote, libro: cantidadStock(s, { material: m, centro: c, almacen: a, lote: x.lote, especial: '', proveedor: '' }), contado: null, diferencia: null })),
  };
  s.docs.inventario[numero] = doc;
  DOC(r, 'Documento de inventario', numero);
  r.datos = doc;
  return S(r, `Documento de inventario ${numero} creado (stock contable congelado: ${doc.items.map((i) => fmtQ(i.libro)).join(' / ')}).`);
}

export function mi04Contar(s, numero, conteos, opts = {}) {
  const r = R();
  const doc = s.docs.inventario[String(numero).trim()];
  if (!doc) return E(r, `El documento de inventario ${numero || '(vacío)'} no existe.`);
  if (doc.estado === 'Contabilizado') return E(r, `El documento ${doc.numero} ya está contabilizado.`);
  for (const it of doc.items) {
    const v = conteos[it.pos];
    if (v === '' || v == null || !(num(v) >= 0)) E(r, `Posición ${it.pos}: indique la cantidad contada (≥ 0).`);
  }
  if (puerta(r, opts)) return r;
  for (const it of doc.items) { it.contado = num(conteos[it.pos]); it.diferencia = Math.round((it.contado - it.libro) * 1000) / 1000; }
  doc.estado = 'Contado';
  DOC(r, 'Documento de inventario', doc.numero);
  r.datos = doc;
  return S(r, `Conteo registrado en ${doc.numero}. Diferencias: ${doc.items.map((i) => fmtQ(i.diferencia)).join(' / ')}.`);
}

export function mi07Contabilizar(s, numero, { series = {} } = {}, opts = {}) {
  const r = R();
  const doc = s.docs.inventario[String(numero).trim()];
  if (!doc) return E(r, `El documento de inventario ${numero || '(vacío)'} no existe.`);
  if (doc.estado === 'Creado') return E(r, `El documento ${doc.numero} no tiene conteo (MI04).`);
  if (doc.estado === 'Contabilizado') return E(r, `Las diferencias del documento ${doc.numero} ya fueron contabilizadas.`);
  const lineas = doc.items.filter((i) => i.diferencia !== 0).map((i, k) => ({
    pos: k + 1, mov: i.diferencia > 0 ? '701' : '702', material: i.material, centro: doc.centro, almacen: doc.almacen, lote: i.lote, cantidad: Math.abs(i.diferencia), series: series[i.pos] || [], docInventario: doc.numero,
  }));
  if (!lineas.length) {
    if (puerta(r, opts)) return r;
    doc.estado = 'Contabilizado';
    return S(r, `Documento ${doc.numero} cerrado sin diferencias.`);
  }
  validarLineas(s, lineas, r);
  if (puerta(r, opts)) return r;
  const md = crearDocMaterial(s, 'MI07', { texto: `Diferencias de inventario ${doc.numero}`, referencia: `Inventario ${doc.numero}` }, lineas, r);
  doc.estado = 'Contabilizado';
  doc.docMaterial = md.numero;
  return S(r, `Diferencias contabilizadas: documento de material ${md.numero} (mov. ${lineas.map((l) => l.mov).join(', ')}).`);
}

// ======================================================================
// EWM — VL31N / PRDI / MON / VL01N / PRDO
// ======================================================================
const EWM_REGLA_CT03 = `[${ETIQUETA_SIM}: la recepción EWM se dirige al centro CT03 / nº de almacén EW03]`;

export function vl31nCrear(s, d, opts = {}) {
  const r = R();
  const po = s.docs.pedidos[String(d.pedido || '').trim()];
  if (!po) return E(r, `El pedido ${d.pedido || '(vacío)'} no existe.`);
  if (po.requiereLiberacion && !po.liberado) return E(r, `El pedido ${po.numero} no está liberado.`);
  if (!d.fechaEntrega) E(r, 'Indique la fecha de entrega.');
  if (!String(d.idExterno || '').trim()) E(r, 'Indique el identificador externo.');
  const it = d.item || {};
  const pi = po.items.find((x) => x.pos === Number(it.posPedido || 10));
  if (!pi) return E(r, 'Posición de pedido no encontrada.');
  const q = num(it.cantidad);
  const abierta = pi.cantidad - pi.recibido - (pi.enEntrega || 0);
  if (!(q > 0)) E(r, 'Indique una cantidad mayor que cero.');
  else if (q > abierta) E(r, `La cantidad ${fmtQ(q)} supera la cantidad abierta del pedido (${fmtQ(Math.max(abierta, 0))}).`);
  const mat = material(s, pi.material);
  const series = lista(it.series);
  const lote = up(it.lote);
  if (mat.perfilSerie) {
    if (series.length !== q) E(r, `Material serializado: asigne ${fmtQ(q)} número(s) de serie (asignados: ${series.length}).`);
    for (const sn of series) {
      const ser = s.maestros.series[`${pi.material}|${sn}`];
      if (!ser) {
        if (s.config.seriesAutoEnEM) I(r, `El número de serie ${sn} se creará al grabar la entrega (perfil de serie con creación automática). [${ETIQUETA_SIM}]`);
        else E(r, `El número de serie ${sn} no existe para ${pi.material}.`);
      } else if (ser.estado !== 'AVLB') E(r, `Número de serie ${sn} no disponible (estado ${ESTADO_SERIE[ser.estado]}).`);
      else if (ser.entrega) E(r, `Número de serie ${sn} ya asignado a la entrega ${ser.entrega}.`);
    }
  } else if (series.length) E(r, 'El material no tiene perfil de número de serie.');
  if (mat.gestionLotes && lote) {
    const lt = s.maestros.lotes[`${pi.material}|${lote}`];
    if (!lt) E(r, `El lote ${lote} no existe.`);
    else if (lt.bloqueado) E(r, `El lote ${lote} está bloqueado.`);
  } else if (!mat.gestionLotes && lote) E(r, 'El material no está sujeto a gestión de lotes.');
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'entregaEntrante');
  const ewm = s.org.centros.CT03.ewm;
  const ent = {
    numero, pedido: po.numero, posPedido: pi.pos, proveedor: po.proveedor, fechaEntrega: d.fechaEntrega, idExterno: String(d.idExterno).trim(),
    material: pi.material, cantidad: q, lote, series, centro: 'CT03', almacen: s.maestros.ewm[ewm].almacenIM, almacenEWM: ewm,
    estado: 'Distribuida a EWM', estadoEM: 'No iniciada', docMaterial: null, creado: hoy(),
  };
  s.docs.entregasEntrantes[numero] = ent;
  pi.enEntrega = (pi.enEntrega || 0) + q;
  for (const sn of series) {
    const k = `${pi.material}|${sn}`;
    if (!s.maestros.series[k]) s.maestros.series[k] = { material: pi.material, serie: sn, estado: 'AVLB', centro: '', almacen: '', lote: '', especial: '', proveedor: '', ewm: null, creado: hoy(), historial: [{ fecha: hoy(), evento: `Creada automáticamente en la entrega ${numero}` }] };
    s.maestros.series[k].entrega = numero;
    s.maestros.series[k].historial.push({ fecha: hoy(), evento: `Asignada a la entrega entrante ${numero}`, estado: 'AVLB' });
  }
  DOC(r, 'Entrega entrante', numero);
  r.datos = ent;
  S(r, `Entrega entrante ${numero} grabada.`);
  S(r, `Entrega ${numero} distribuida al número de almacén EWM ${ewm}.`);
  I(r, EWM_REGLA_CT03);
  return r;
}

function ewmSumar(s, loc, delta, series = [], agregarSeries = true) {
  let rec = s.ewmStock.find((x) => x.almacenEWM === loc.almacenEWM && x.ubicacion === loc.ubicacion && x.material === loc.material && x.lote === (loc.lote || ''));
  if (!rec) { rec = { almacenEWM: loc.almacenEWM, ubicacion: loc.ubicacion, material: loc.material, lote: loc.lote || '', cantidad: 0, series: [] }; s.ewmStock.push(rec); }
  rec.cantidad = Math.round((rec.cantidad + delta) * 1000) / 1000;
  if (agregarSeries) rec.series.push(...series); else rec.series = rec.series.filter((x) => !series.includes(x));
  if (rec.cantidad <= 0) s.ewmStock.splice(s.ewmStock.indexOf(rec), 1);
}
const tareasAbiertasDesde = (s, almacenEWM, ubic, m) => Object.values(s.docs.tareasEWM).filter((t) => t.estado === 'Abierta' && t.almacenEWM === almacenEWM && t.ubicOrigen === ubic && t.material === m && !t.entregaEntrante).reduce((a, t) => a + t.cantidad, 0);
export const ewmDisponible = (s, almacenEWM, ubic, m) => (s.ewmStock.filter((x) => x.almacenEWM === almacenEWM && x.ubicacion === ubic && x.material === m).reduce((a, x) => a + x.cantidad, 0)) - tareasAbiertasDesde(s, almacenEWM, ubic, m);

export function prdiEntrada(s, numero, opts = {}) {
  const r = R();
  const ent = s.docs.entregasEntrantes[String(numero || '').trim()];
  if (!ent) return E(r, `La entrega entrante ${numero || '(vacía)'} no existe en EWM.`);
  if (ent.estadoEM === 'Concluida') return E(r, `La entrada de mercancías de la entrega ${ent.numero} ya está concluida.`);
  const mat = material(s, ent.material);
  if (mat.gestionLotes && !ent.lote) return E(r, `Indique el lote en la entrega ${ent.numero} (material sujeto a lotes).`);
  const l = { pos: 1, mov: '101', material: ent.material, centro: ent.centro, almacen: ent.almacen, lote: ent.lote, cantidad: ent.cantidad, series: [...ent.series], pedido: ent.pedido, posPedido: ent.posPedido, entrega: ent.numero, ewm: { almacenEWM: ent.almacenEWM, ubicacion: 'ZONA-EM' } };
  validarLineas(s, [l], r, { permitirEWM: true });
  if (puerta(r, opts)) return r;
  const pi = s.docs.pedidos[ent.pedido].items.find((x) => x.pos === ent.posPedido);
  pi.enEntrega -= ent.cantidad;
  const md = crearDocMaterial(s, '/SCWM/PRDI', { texto: `EM entrega entrante ${ent.numero}`, referencia: `Entrega ${ent.numero}` }, [l], r);
  ewmSumar(s, { almacenEWM: ent.almacenEWM, ubicacion: 'ZONA-EM', material: ent.material, lote: ent.lote }, ent.cantidad, ent.series);
  for (const sn of ent.series) s.maestros.series[`${ent.material}|${sn}`].ewm = { almacenEWM: ent.almacenEWM, ubicacion: 'ZONA-EM' };
  ent.estadoEM = 'Concluida';
  ent.docMaterial = md.numero;
  return S(r, `Entrada de mercancías concluida para la entrega ${ent.numero} (doc. material ${md.numero}). Stock en ZONA-EM de ${ent.almacenEWM}.`);
}

export function ewmCrearTarea(s, d, opts = {}) {
  const r = R();
  const almacenEWM = up(d.almacenEWM || 'EW03');
  const wh = s.maestros.ewm[almacenEWM];
  if (!wh) return E(r, `Número de almacén ${almacenEWM} no existe.`);
  let t;
  if (d.entregaEntrante) {
    const ent = s.docs.entregasEntrantes[String(d.entregaEntrante).trim()];
    if (!ent) return E(r, `La entrega entrante ${d.entregaEntrante} no existe.`);
    if (Object.values(s.docs.tareasEWM).some((x) => x.entregaEntrante === ent.numero && x.estado === 'Abierta')) return E(r, `Ya existe una tarea abierta para la entrega ${ent.numero}.`);
    if (ent.ubicada) return E(r, `La entrega ${ent.numero} ya fue ubicada.`);
    t = { tipo: 'Ubicación (entrada)', material: ent.material, lote: ent.lote, cantidad: ent.cantidad, series: [...ent.series], ubicOrigen: 'ZONA-EM', entregaEntrante: ent.numero };
  } else {
    const m = up(d.material);
    if (!material(s, m)) return E(r, `El material ${m || '(vacío)'} no existe.`);
    const q = num(d.cantidad);
    if (!(q > 0)) return E(r, 'Indique una cantidad mayor que cero.');
    const orig = up(d.ubicOrigen);
    if (!wh.ubicaciones[orig]) return E(r, `La ubicación de origen ${orig || '(vacía)'} no existe en ${almacenEWM}.`);
    const disp = ewmDisponible(s, almacenEWM, orig, m);
    if (q > disp) return E(r, `Stock insuficiente en EWM ${almacenEWM}, ubicación ${orig}: disponible ${fmtQ(disp)}, requerido ${fmtQ(q)}.`);
    const rec = s.ewmStock.find((x) => x.almacenEWM === almacenEWM && x.ubicacion === orig && x.material === m);
    t = { tipo: 'Reubicación', material: m, lote: rec?.lote || '', cantidad: q, series: esSerializado(s, m) ? rec.series.slice(0, q) : [], ubicOrigen: orig };
  }
  const dest = up(d.ubicDestino);
  if (!dest) E(r, 'Indique la ubicación de destino.');
  else if (!wh.ubicaciones[dest]) E(r, `Ubicación ${dest} no válida: no existe en el número de almacén ${almacenEWM}.`);
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'tarea');
  const tarea = { numero, almacenEWM, ...t, ubicDestino: dest, estado: 'Abierta', creada: hoy() };
  s.docs.tareasEWM[numero] = tarea;
  DOC(r, 'Tarea de almacén', numero);
  r.datos = tarea;
  return S(r, `Tarea de almacén ${numero} creada (${tarea.tipo}: ${tarea.ubicOrigen} → ${dest}).`);
}

export function ewmConfirmarTarea(s, numero, { ubicDestinoReal } = {}, opts = {}) {
  const r = R();
  const t = s.docs.tareasEWM[String(numero || '').trim()];
  if (!t) return E(r, `La tarea ${numero || '(vacía)'} no existe.`);
  if (t.estado !== 'Abierta') return E(r, `La tarea ${t.numero} ya está ${t.estado.toLowerCase()}.`);
  const wh = s.maestros.ewm[t.almacenEWM];
  const dest = up(ubicDestinoReal) || t.ubicDestino;
  if (!wh.ubicaciones[dest]) return E(r, `Ubicación ${dest} no válida: no existe en el número de almacén ${t.almacenEWM}. Tarea no confirmada.`);
  if (t.entregaEntrante) {
    const ent = s.docs.entregasEntrantes[t.entregaEntrante];
    if (ent.estadoEM !== 'Concluida') return E(r, `Contabilice primero la entrada de mercancías de la entrega ${ent.numero} (/SCWM/PRDI).`);
  }
  const fisico = s.ewmStock.filter((x) => x.almacenEWM === t.almacenEWM && x.ubicacion === t.ubicOrigen && x.material === t.material).reduce((a, x) => a + x.cantidad, 0);
  if (fisico < t.cantidad) return E(r, `Stock insuficiente en la ubicación ${t.ubicOrigen} para confirmar la tarea.`);
  if (puerta(r, opts)) return r;
  ewmSumar(s, { almacenEWM: t.almacenEWM, ubicacion: t.ubicOrigen, material: t.material, lote: t.lote }, -t.cantidad, t.series, false);
  ewmSumar(s, { almacenEWM: t.almacenEWM, ubicacion: dest, material: t.material, lote: t.lote }, t.cantidad, t.series);
  for (const sn of t.series) { const ser = s.maestros.series[`${t.material}|${sn}`]; ser.ewm = { almacenEWM: t.almacenEWM, ubicacion: dest }; ser.historial.push({ fecha: hoy(), evento: `Tarea EWM ${t.numero}: ${t.ubicOrigen} → ${dest}`, estado: ser.estado }); }
  t.estado = 'Confirmada';
  t.ubicDestinoReal = dest;
  t.confirmada = hoy();
  if (t.entregaEntrante) s.docs.entregasEntrantes[t.entregaEntrante].ubicada = true;
  if (t.entregaSalida) { const es = s.docs.entregasSalida[t.entregaSalida]; es.pickeado += t.cantidad; es.estadoPicking = es.pickeado >= es.cantidad ? 'Concluido' : 'Parcial'; }
  DOC(r, 'Tarea de almacén', t.numero);
  r.datos = t;
  return S(r, `Tarea de almacén ${t.numero} confirmada en la ubicación ${dest}.`);
}

export function vl01nCrear(s, d, opts = {}) {
  const r = R();
  const c = up(d.centro || 'CT03'), a = up(d.almacen || 'EW03');
  const m = up(d.material);
  if (!esAlmacenEWM(s, c, a)) E(r, `Solo se simulan entregas de salida desde el almacén EWM (CT03/EW03). [${ETIQUETA_SIM}]`);
  if (!material(s, m)) E(r, `El material ${m || '(vacío)'} no existe.`);
  const q = num(d.cantidad);
  if (!(q > 0)) E(r, 'Indique una cantidad mayor que cero.');
  if (!d.fecha) E(r, 'Indique la fecha de salida de mercancías.');
  if (puerta(r, opts)) return r;
  const numero = sig(s, 'entregaSalida');
  const es = { numero, centro: c, almacen: a, almacenEWM: s.org.centros[c].ewm, material: m, cantidad: q, fecha: d.fecha, destinatario: d.destinatario || 'Salida interna de prueba (ficticio)', pickeado: 0, estadoPicking: 'No iniciado', estadoSM: 'No iniciada', docMaterial: null, creado: hoy() };
  s.docs.entregasSalida[numero] = es;
  DOC(r, 'Entrega de salida', numero);
  r.datos = es;
  S(r, `Entrega de salida ${numero} grabada.`);
  return S(r, `Entrega ${numero} distribuida al número de almacén EWM ${es.almacenEWM}.`);
}

export function prdoCrearPicking(s, numero, { cantidad, ubicOrigen } = {}, opts = {}) {
  const r = R();
  const es = s.docs.entregasSalida[String(numero || '').trim()];
  if (!es) return E(r, `La entrega de salida ${numero || '(vacía)'} no existe en EWM.`);
  const q = cantidad === undefined || cantidad === '' ? es.cantidad - es.pickeado : num(cantidad);
  if (!(q > 0)) return E(r, 'Indique una cantidad de picking mayor que cero.');
  const wh = s.maestros.ewm[es.almacenEWM];
  const ubics = Object.keys(wh.ubicaciones).filter((u) => u !== 'ZONA-SM');
  const totalDisp = ubics.reduce((a, u) => a + ewmDisponible(s, es.almacenEWM, u, es.material), 0);
  if (q > totalDisp) return E(r, `Stock insuficiente en EWM ${es.almacenEWM} para ${es.material}: disponible ${fmtQ(totalDisp)}, picking solicitado ${fmtQ(q)}. Picking no creado.`);
  const pendiente = es.cantidad - es.pickeado - Object.values(s.docs.tareasEWM).filter((t) => t.entregaSalida === es.numero && t.estado === 'Abierta').reduce((a, t) => a + t.cantidad, 0);
  if (q > pendiente) return E(r, `La cantidad de picking ${fmtQ(q)} supera la cantidad pendiente de la entrega (${fmtQ(pendiente)}).`);
  const orig = up(ubicOrigen) || ubics.filter((u) => u !== 'ZONA-EM').concat(['ZONA-EM']).find((u) => ewmDisponible(s, es.almacenEWM, u, es.material) >= q);
  if (!orig || !wh.ubicaciones[orig] || ewmDisponible(s, es.almacenEWM, orig, es.material) < q) return E(r, `No hay una ubicación con ${fmtQ(q)} disponibles (${orig || 'sin propuesta'}).`);
  if (puerta(r, opts)) return r;
  const rec = s.ewmStock.find((x) => x.almacenEWM === es.almacenEWM && x.ubicacion === orig && x.material === es.material);
  const numeroT = sig(s, 'tarea');
  const t = { numero: numeroT, almacenEWM: es.almacenEWM, tipo: 'Picking (salida)', material: es.material, lote: rec.lote, cantidad: q, series: esSerializado(s, es.material) ? rec.series.slice(0, q) : [], ubicOrigen: orig, ubicDestino: 'ZONA-SM', entregaSalida: es.numero, estado: 'Abierta', creada: hoy() };
  s.docs.tareasEWM[numeroT] = t;
  DOC(r, 'Tarea de almacén', numeroT);
  r.datos = t;
  if (t.series.length) I(r, `Números de serie propuestos desde ${orig}: ${t.series.join(', ')}.`);
  return S(r, `Tarea de picking ${numeroT} creada para la entrega ${es.numero} (${orig} → ZONA-SM).`);
}

export function prdoContabilizarSalida(s, numero, opts = {}) {
  const r = R();
  const es = s.docs.entregasSalida[String(numero || '').trim()];
  if (!es) return E(r, `La entrega de salida ${numero || '(vacía)'} no existe.`);
  if (es.estadoSM === 'Concluida') return E(r, `La salida de mercancías de la entrega ${es.numero} ya está contabilizada.`);
  if (es.pickeado < es.cantidad) return E(r, `Picking incompleto (${fmtQ(es.pickeado)} de ${fmtQ(es.cantidad)}): no se puede contabilizar la salida.`);
  const tareas = Object.values(s.docs.tareasEWM).filter((t) => t.entregaSalida === es.numero && t.estado === 'Confirmada');
  const series = tareas.flatMap((t) => t.series);
  const lote = tareas[0]?.lote || '';
  const l = { pos: 1, mov: '601', material: es.material, centro: es.centro, almacen: es.almacen, lote, cantidad: es.cantidad, series, entrega: es.numero, ewm: { almacenEWM: es.almacenEWM, ubicacion: 'ZONA-SM' } };
  validarLineas(s, [l], r, { permitirEWM: true });
  if (puerta(r, opts)) return r;
  const md = crearDocMaterial(s, opts.tcode || '/SCWM/PRDO', { texto: `SM entrega ${es.numero}`, referencia: `Entrega ${es.numero}` }, [l], r);
  ewmSumar(s, { almacenEWM: es.almacenEWM, ubicacion: 'ZONA-SM', material: es.material, lote }, -es.cantidad, series, false);
  for (const sn of series) s.maestros.series[`${es.material}|${sn}`].ewm = null;
  es.estadoSM = 'Concluida';
  es.docMaterial = md.numero;
  S(r, `Salida de mercancías contabilizada para la entrega ${es.numero} (doc. material ${md.numero}, mov. 601).`);
  return I(r, 'El mov. 601 (SM para entrega) no figura en la Precondición 11 del Excel; se usa como movimiento estándar de entregas de salida.');
}

// ======================================================================
// SE16N — vistas de tablas (simuladas sobre el estado del sandbox)
// ======================================================================
export const TABLAS_SE16N = {
  MARA: 'Materiales (vista simulada)',
  MCH1: 'Lotes (vista simulada)',
  EQUI: 'Números de serie (vista simulada)',
  EBAN: 'Solicitudes de pedido (vista simulada)',
  EKKO: 'Cabeceras de contratos/pedidos (vista simulada)',
  EKPO: 'Posiciones de contratos/pedidos (vista simulada)',
  MKPF: 'Cabeceras de documentos de material (vista simulada)',
  MSEG: 'Posiciones de documentos de material (vista simulada)',
  RESB: 'Reservas (vista simulada)',
  LIKP: 'Entregas (vista simulada)',
};
export function se16n(s, tabla) {
  const d = s.docs;
  switch (up(tabla)) {
    case 'MARA': return Object.values(s.maestros.materiales).map((m) => ({ MATNR: m.material, MTART: m.tipo, MATKL: m.grupoArticulos, MEINS: m.umBase, MAKTX: m.descripcion, SERNP: m.perfilSerie, XCHPF: m.gestionLotes ? 'X' : '' }));
    case 'MCH1': return Object.values(s.maestros.lotes).map((l) => ({ MATNR: l.material, CHARG: l.lote, ZUSTD: l.bloqueado ? 'X' : '', ORIGEN: l.origen }));
    case 'EQUI': return Object.values(s.maestros.series).map((x) => ({ MATNR: x.material, SERNR: x.serie, ESTADO: x.estado, WERK: x.centro, LAGERORT: x.almacen, CHARG: x.lote, SOBKZ: x.especial, LIFNR: x.proveedor }));
    case 'EBAN': return Object.values(d.solped).flatMap((p) => p.items.map((i) => ({ BANFN: p.numero, BNFPO: i.pos, MATNR: i.material, MENGE: i.cantidad, WERKS: i.centro, PREIS: i.precio, FRGKZ: p.liberacion.indicador })));
    case 'EKKO': return [...Object.values(d.contratos).map((c) => ({ EBELN: c.numero, BSART: c.clase, LIFNR: c.proveedor, EKORG: c.orgCompras, EKGRP: c.grupoCompras })), ...Object.values(d.pedidos).map((p) => ({ EBELN: p.numero, BSART: p.clase, LIFNR: p.proveedor, EKORG: p.orgCompras, EKGRP: p.grupoCompras, ESTADO: p.estado }))];
    case 'EKPO': return [...Object.values(d.contratos).flatMap((c) => c.items.map((i) => ({ EBELN: c.numero, EBELP: i.pos, MATNR: i.material, KTMNG: i.cantidadPrevista, NETPR: i.precioNeto }))), ...Object.values(d.pedidos).flatMap((p) => p.items.map((i) => ({ EBELN: p.numero, EBELP: i.pos, MATNR: i.material, MENGE: i.cantidad, NETPR: i.precio, WEMNG: i.recibido })))];
    case 'MKPF': return Object.values(d.material).map((m) => ({ MBLNR: m.numero, MJAHR: m.anio, BUDAT: m.fecha, TCODE: m.tcode, BKTXT: m.texto, ANULADO_POR: m.anuladoPor || '', ANULA_A: m.anulaA || '' }));
    case 'MSEG': return Object.values(d.material).flatMap((m) => m.items.map((i) => ({ MBLNR: m.numero, ZEILE: i.pos, BWART: i.mov, MATNR: i.material, WERKS: i.centro, LGORT: i.almacen, CHARG: i.lote, MENGE: i.cantidad, DMBTR: i.importe, EBELN: i.pedido, KOSTL: i.ceco, LIFNR: i.proveedor, UMWRK: i.centroDest, UMLGO: i.almacenDest })));
    case 'RESB': return Object.values(d.reservas).flatMap((x) => x.items.map((i) => ({ RSNUM: x.numero, RSPOS: i.pos, BWART: x.mov, MATNR: i.material, WERKS: x.centro, LGORT: x.almacen, BDMNG: i.cantidad, ENMNG: i.retirada, KZEAR: i.final ? 'X' : '' })));
    case 'LIKP': return [...Object.values(d.entregasEntrantes).map((e) => ({ VBELN: e.numero, TIPO: 'Entrante', REF: e.pedido, MATNR: e.material, LFIMG: e.cantidad, ESTADO: e.estadoEM })), ...Object.values(d.entregasSalida).map((e) => ({ VBELN: e.numero, TIPO: 'Salida', MATNR: e.material, LFIMG: e.cantidad, ESTADO: e.estadoSM }))];
    default: return null;
  }
}
