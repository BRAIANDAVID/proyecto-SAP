# Simulador Web Local de SAP S/4HANA (MM + EWM)

> ⚠️ **DATOS Y REGLAS FICTICIOS.** Este proyecto es un **simulador de práctica para portfolio de QA SAP**.
> Todos los códigos (materiales, proveedores, centros, documentos) y todas las reglas de negocio son **inventados o simulados**.
> No tiene relación con datos productivos ni de clientes, no se conecta con ningún sistema SAP y no reproduce código de SAP.
> "SAP" y "S/4HANA" se mencionan solo como referencia del dominio funcional que se practica.

Sandbox **100 % local y offline** (Node.js sin dependencias + HTML/JS puro) para ejecutar el
**Plan E2E estándar MM / EWM** de `docs/Plan_E2E_MM_EWM_estandar_completo.xlsx`:
34 casos (`E2E-001` … `E2E-034`), 94 pasos detallados, 12 precondiciones y 74 transacciones del catálogo.

---

## Inicio rápido

Requisito: **Node.js 18 o superior** (no hace falta `npm install`).

```bash
npm start            # http://127.0.0.1:5180  (solo escucha en localhost)
npm test             # smoke tests + autoprueba de los 41 casos (modo estándar y estricto)
npm run smoke        # solo los smoke tests
npm run report       # exporta evidencias/reporte-evidencias-*.{json,md,csv}
npm run reset        # restaura data/sandbox-db.json desde el seed inicial
npm run import-excel # regenera data/plan-e2e.json desde el Excel de docs/
npm run build-seed   # regenera data/seed-initial.json
```

Otro puerto: `PORT=8080 npm start` (en PowerShell: `$env:PORT=8080; npm start`).

### Compartir con quien no tiene Node ni Git (Windows)

Desde la carpeta del proyecto, en una terminal con Node disponible:

```powershell
npm run paquete
```

Crea `Simulador-SAP-portable.zip` en el Escritorio con el simulador, una copia de `node.exe` y `Iniciar simulador.bat`. No incluye tu `data/sandbox-db.json`, snapshots ni evidencias. Quien lo recibe: **Extraer todo** → doble clic en **`Iniciar simulador.bat`** → se abre `http://127.0.0.1:5180`. Cada copia guarda su propio avance en su carpeta `data`. Si Windows muestra "Windows protegió su PC": *Más información → Ejecutar de todas formas* (consultar antes con IT si hay políticas sobre ejecutables).

---

## Qué incluye

| Funcionalidad | Detalle |
|---|---|
| **Plan del Excel (literal)** | `data/plan-e2e.json` se genera con un lector `.xlsx` propio (`server/xlsx-reader.js`); los textos de las 7 hojas se copian sin cambios. |
| **Interfaz estilo Fiori Launchpad** | Shell bar blanca (menú, búsqueda, notificaciones, ayuda, usuario), pestañas de espacios (*Mi página de inicio*, *Materiales y Servicios*, *EWM Almacenes*, *Calidad (QM)*, *Compras e Inventario*, *Auditoría QA*), tiles de 176×176 con contadores en vivo y transacciones con cabecera tipo Object Page y barra de estado de colores (verde / amarillo / rojo). Inspirada en los temas Horizon / Quartz Light, sin recursos externos. |
| **Mi página de inicio** | *Tareas (N)* con los documentos pendientes reales del sandbox (SolPed para ME54N, pedidos para ME29N, tareas EWM abiertas en /SCWM/MON) y botones **AUTORIZAR** (llaman al motor) / **RECHAZAR** (solo oculta la tarea en la bandeja: regla simulada, el motor no modela el rechazo); *Noticias*, *Páginas* de acceso rápido y *Aplicaciones* (Favoritos / Mayor uso / Uso reciente). |
| **Búsqueda / barra de comandos** | Campo "Buscar en aplicaciones o /n…": nombre de aplicación, código (`MIGO`), comando (`/nMM01`, `/n/SCWM/MON`) o caso (`E2E-016`). Las transacciones del catálogo que no están simuladas lo informan con una advertencia. |
| **33 transacciones simuladas** | MM01/02/03, MSC1N/2N, IQ01/03, ME51N/53N/54N, ME31K/33K, ME21N/23N/29N, MIGO, MB1B, MBST, MB21/23, MB51/52, MMBE, MI01/04/07, VL31N, VL01N, VL02N, /SCWM/PRDI, /SCWM/MON, /SCWM/PRDO, SE16N. |
| **Suite QA (drawer lateral)** | Oculto por defecto; se abre desde la shell bar, el botón flotante o la búsqueda. Se puede **acoplar** a la derecha para trabajar en la transacción en paralelo. Incluye exportación de evidencias. Lista E2E-001…E2E-034 en orden, *Depende de* (con el estado de cada dependencia), precondición, resultado esperado, criterio de verificación y los 94 pasos con botones a la transacción. |
| **Resultados y evidencias** | Estado `Pendiente` / `OK` / `Falla` / `Bloqueado` por caso **y por paso**, *Resultado real / observación*, y registro automático de mensajes y documentos asociado al paso activo. |
| **Exportación** | Reporte JSON / Markdown / CSV (descarga desde el navegador y copia en `evidencias/`). |
| **Persistencia JSON** | `data/sandbox-db.json` (estado actual) y `data/seed-initial.json` (estado inicial = precondiciones). |
| **Snapshots** | Manuales, automáticos al marcar un caso OK ("Después de E2E-0xx") y de respaldo antes de cada restauración, en `data/snapshots/`. |
| **Preparar estado** | Restaura el seed y ejecuta automáticamente (autopiloto con los valores del Excel) las dependencias del caso. Pensado para E2E-022, E2E-027, E2E-030 y cualquier caso cuyas dependencias se consumieron. |
| **Autoprueba** | Ejecuta un caso sobre una copia aislada y compara con el resultado esperado del Excel. Valida el simulador; **no** marca casos. |
| **Precondiciones en vivo** | *Auditoría QA → Resumen* evalúa las 12 precondiciones sobre el estado actual del sandbox. |

### Perfiles de material

| Perfil | Material | Serie | Lote | Origen |
|---|---|---|---|---|
| Serializado + Lote | `MAT-TST-0001` | ✔ (`SER-TST`) | ✔ | Excel (E2E-001); el lote "según configuración" de E2E-016/E2E-019 |
| Solo lote | `MAT-TST-0002` | — | ✔ | Excel (E2E-002) |
| Sin serie ni lote | `MAT-TST-0003` | — | — | Excel (E2E-003) |
| Solo serializado (sin lote) | `MAT-TST-0004` *(transformador genérico ficticio)* | ✔ obligatoria | — | **Agregado** (SIM-MAT-01) |

En MM01 hay una *plantilla de perfil* que precarga el perfil de número de serie y la gestión de lotes.

### Suite agregada del simulador (claramente separada del Excel)

| ID | Tipo | Qué prueba |
|---|---|---|
| SIM-MAT-01 | Positivo | Crear `MAT-TST-0004` solo serializado y sin lote |
| SIM-MAT-02 | Positivo | Series `SN-TRF-0001/0002` para el transformador |
| SIM-MAT-03 | Negativo | Crear lote para un material sin gestión de lotes |
| SIM-RES-01 | Positivo | **MB21**: reserva 301 CT01/A001 → CT02/A002 |
| SIM-RES-02 | Positivo | **MB23** + MMBE: cantidad reservada |
| SIM-RES-03 | Positivo | MB1B con referencia a la reserva → retiro final |
| SIM-RES-04 | Negativo | MB21 con cantidad 0 |
| SMK-01…07 | Smoke | Plan cargado (34/94/74), barra de comandos (13 transacciones clave), ciclo compras→EM, anulación, flujo EWM, reserva y seed restaurable |

---

## Reglas configurables ("advierte o bloquea según configuración")

Cuando el Excel dice que el sistema *advierte o bloquea según configuración*, el sandbox permite elegir el modo en
**Configuración**. Todos los mensajes que genera llevan la etiqueta **"Regla simulada del sandbox"**.

| Caso | Situación | Modo estándar | Modo estricto |
|---|---|---|---|
| E2E-009 | SolPed sin precio de valoración | Advierte; se graba al confirmar | Bloquea |
| E2E-012 | Contrato que referencia una SolPed sin liberar | Advierte; continúa al confirmar | Impide la referencia |
| E2E-018 | EM con cantidad mayor a la pedida | Advierte; se contabiliza al confirmar | Bloquea si supera la tolerancia (%) |

Otros interruptores del sandbox: estrategia de liberación de la SolPed (1 o 2 códigos), pedido sujeto a liberación (E2E-015)
y creación automática de números de serie al contabilizar la EM.
Una advertencia se confirma pulsando otra vez **Grabar / Contabilizar** (equivale al *Enter* de SAP GUI).

---

## Decisiones de fidelidad e interpretación

El simulador **no contradice** los pasos del Excel. Donde el Excel no define un dato o deja el comportamiento abierto,
se tomó la decisión mínima y se muestra en la UI como *Nota del simulador* o *Regla simulada del sandbox*:

- **Códigos que el Excel no define**: grupo de artículos `GRP-TST`, sector `TST`, perfil de serie `SER-TST`, zonas EWM `ZONA-EM` / `ZONA-SM`, identificador externo `EXT-TST-0001`, numeración de documentos.
- **Clases de documento** literales del Excel: SolPed `SOLP` y contrato `CPRO` ("según versión").
- **E2E-005** usa el número `MAT-TST-0004` sin grabarlo; el transformador `MAT-TST-0004` se crea después en SIM-MAT-01.
- **Lote de MAT-TST-0001**: E2E-016 dice "LT-TST-01 … para MAT-TST-0002 o MAT-TST-0001 según configuración". El autopiloto usa el perfil *Serializado + Lote* para que E2E-019 (lote bloqueado) pueda ejecutarse contra el pedido.
- **E2E-016**: cantidad 10 de un material serializado exige 10 series. *Proponer series* completa `SN-TST-0003…` (creación automática simulada).
- **E2E-030**: el pedido de E2E-013 es del centro CT01; la entrega entrante se dirige a **CT03 / EW03** como regla simulada para poder practicar el flujo EWM.
- **E2E-033**: el Excel no define cliente; la entrega de salida es una "salida interna de prueba" y la SM usa el mov. 601 (no figura en la Precondición 11).
- **Dependencias consumidas**: E2E-020 anula la EM de E2E-016 y E2E-022 traslada SN-TST-0002. Por eso E2E-022, E2E-023, E2E-026, E2E-027, E2E-029 y E2E-030 sugieren *Preparar estado* o *Restaurar*.
- **Estados de serie** simulados: `AVLB` (sin stock), `ESTO` (en almacén), `EDEL` (entregada / dada de baja).
- **SE16N** muestra vistas didácticas con nombres de tabla/campo sobre el JSON del sandbox; no son tablas reales.
- **Simplificaciones**: no se valida la ampliación del material por centro, no hay contabilidad FI (FB03 queda como catálogo) y el almacén IM `EW03` de CT03 representa el número de almacén EWM `EW03`.

`npm test` verifica que los 41 casos (34 del Excel + 7 agregados) se comportan como indica su *Resultado esperado*
en **ambos modos** de las reglas configurables.

---

## Estructura

```
.
├── server/                 # Node.js sin dependencias
│   ├── server.js           # HTTP en 127.0.0.1: UI estática + API JSON (db, seed, snapshots, export)
│   ├── xlsx-reader.js      # lector mínimo .xlsx (ZIP + XML)
│   ├── import-excel.js     # Excel -> data/plan-e2e.json
│   ├── build-seed.js       # -> data/seed-initial.json
│   ├── report.js           # exportación por CLI
│   ├── test.js             # smoke + autoprueba
│   └── paths.js
├── src/                    # UI (ES modules, sin build ni CDN)
│   ├── index.html · styles.css · app.js
│   ├── engine/             # motor de reglas puro (se usa en navegador y en Node)
│   │   ├── engine.js       # maestros, compras, MIGO/MB1B/MBST, stock, reservas, inventario, EWM
│   │   ├── autopilot.js    # guiones por caso con los valores del Excel
│   │   ├── smoke.js · report.js · tcodes.js · db.js
│   └── ui/                 # shell bar, launchpad, catálogo de espacios, pantallas (MM, movimientos, EWM), Suite QA y vistas
├── data/
│   ├── plan-e2e.json       # copia literal del Excel (generado)
│   ├── sim-extensions.json # casos agregados, smoke, notas y reglas configurables
│   ├── seed-initial.json   # estado inicial + resultados en Pendiente
│   ├── sandbox-db.json     # estado actual (ignorado por git; se crea al iniciar)
│   └── snapshots/          # snapshots (ignorado por git)
├── docs/
│   └── Plan_E2E_MM_EWM_estandar_completo.xlsx
└── evidencias/             # reportes exportados (ignorado por git)
```

### API local

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/plan` | Plan del Excel + extensiones |
| GET / PUT | `/api/db` | Leer / guardar `data/sandbox-db.json` |
| GET | `/api/seed` | Seed inicial |
| POST | `/api/reset` | Restaurar el seed (`{ "conservarResultados": true }`) |
| GET / POST | `/api/snapshots` | Listar / crear snapshots |
| GET / DELETE | `/api/snapshots/:id` | Leer / borrar un snapshot |
| POST | `/api/export/:fmt` | Generar reporte `json` / `md` / `csv` en `evidencias/` |

---

## Flujo sugerido para el portfolio

1. `npm start` → **Auditoría QA → Resumen**: revisar la leyenda y las precondiciones en vivo.
2. Abrir **Suite QA** y recorrer E2E-001 → E2E-034: **Activar** cada paso, abrir la transacción con su botón `/nXXXX`, ejecutar y marcar el estado.
3. Registrar el *Resultado real / observación* (mensajes y números de documento quedan como evidencia).
4. Antes de E2E-022 / E2E-027 / E2E-030 usar **Preparar estado** o **Restaurar…**.
5. Correr **Auditoría QA → Smoke tests** y la suite del simulador.
6. **Auditoría QA → Evidencias** (o el drawer Suite QA) → exportar Markdown/CSV para adjuntar al portfolio.

## Licencia y aviso

Uso personal y educativo. Proyecto independiente, sin afiliación con SAP SE.
Los datos, documentos, mensajes y reglas son ficticios y existen solo para practicar.
