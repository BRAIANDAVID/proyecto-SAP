// Lector mínimo de .xlsx sin dependencias externas (ZIP + XML).
// Lee valores (incluidos los valores en caché de las fórmulas) de cada hoja.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

function leerZip(buf) {
  // Buscar End Of Central Directory
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Archivo .xlsx inválido (sin directorio ZIP)');
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const archivos = {};
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Directorio ZIP corrupto');
    const metodo = buf.readUInt16LE(p + 10);
    const tamComp = buf.readUInt32LE(p + 20);
    const lenNombre = buf.readUInt16LE(p + 28);
    const lenExtra = buf.readUInt16LE(p + 30);
    const lenComent = buf.readUInt16LE(p + 32);
    const offLocal = buf.readUInt32LE(p + 42);
    const nombre = buf.toString('utf8', p + 46, p + 46 + lenNombre);
    const lnl = buf.readUInt16LE(offLocal + 26);
    const lel = buf.readUInt16LE(offLocal + 28);
    const ini = offLocal + 30 + lnl + lel;
    const datos = buf.subarray(ini, ini + tamComp);
    archivos[nombre] = () => (metodo === 0 ? datos : inflateRawSync(datos)).toString('utf8');
    p += 46 + lenNombre + lenExtra + lenComent;
  }
  return archivos;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function decodificar(t) {
  return t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENT[e] ?? m;
  });
}
const textoDe = (xml) => decodificar([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
const attr = (tag, nombre) => (tag.match(new RegExp(`\\s${nombre}="([^"]*)"`)) || [])[1];

function colIndex(ref) {
  const letras = ref.match(/^[A-Z]+/)[0];
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function leerXlsx(ruta) {
  const zip = leerZip(readFileSync(ruta));
  const leer = (n) => (zip[n] ? zip[n]() : '');
  const compartidas = [...leer('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
  const rels = {};
  for (const m of leer('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)) {
    rels[attr(m[0], 'Id')] = attr(m[0], 'Target');
  }
  const hojas = {};
  for (const m of leer('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)) {
    const nombre = decodificar(attr(m[0], 'name'));
    let destino = rels[attr(m[0], 'r:id')];
    destino = destino.startsWith('/') ? destino.slice(1) : 'xl/' + destino.replace(/^\.\//, '');
    const xml = leer(destino);
    const filas = [];
    for (const fm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const fila = [];
      for (const cm of fm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const tagAttrs = ' ' + cm[1];
        const ref = attr(tagAttrs, 'r');
        const tipo = attr(tagAttrs, 't');
        const cuerpo = cm[2] || '';
        const v = (cuerpo.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let valor = null;
        if (tipo === 's') valor = compartidas[Number(v)];
        else if (tipo === 'inlineStr') valor = textoDe(cuerpo);
        else if (tipo === 'str' || tipo === 'e') valor = v != null ? decodificar(v) : null;
        else if (tipo === 'b') valor = v === '1';
        else if (v != null) valor = Number(v);
        fila[colIndex(ref)] = valor;
      }
      if (fila.some((x) => x !== null && x !== undefined && x !== '')) {
        filas.push(Array.from(fila, (x) => (x === undefined ? null : x)));
      }
    }
    hojas[nombre] = filas;
  }
  return hojas;
}
