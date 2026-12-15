# Crea Simulador-SAP-portable.zip en el Escritorio: simulador + node.exe + "Iniciar simulador.bat".
# Quien lo reciba no necesita instalar Node ni Git: descomprime y hace doble clic en el .bat.
# Solo incluye archivos del proyecto: nunca data/sandbox-db.json, snapshots ni evidencias (datos de quien lo arma).
# Uso (desde la carpeta del proyecto):  npm run paquete
# Archivo en ASCII a proposito (PowerShell 5.1 lee mal UTF-8 sin BOM).
$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent $PSScriptRoot
$escritorio = [Environment]::GetFolderPath('Desktop')
$salida = Join-Path $escritorio 'Simulador-SAP-portable.zip'
$tmp = Join-Path $env:TEMP ("simulador-sap-paquete-" + [guid]::NewGuid().ToString('N'))
$dest = Join-Path $tmp 'Simulador-SAP'

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw 'No se encontro node en esta ventana. Ejecute "fnm use 26" (o abra una terminal con Node) y repita.' }

Write-Host ''
Write-Host '  Armando paquete portable del simulador (datos ficticios)...'
New-Item -ItemType Directory -Path $dest | Out-Null
foreach ($i in @('README.md', 'package.json', 'Iniciar simulador.bat', 'server', 'src', 'docs')) {
  Copy-Item -Path (Join-Path $raiz $i) -Destination $dest -Recurse
}
New-Item -ItemType Directory -Path (Join-Path $dest 'data') | Out-Null
foreach ($f in @('plan-e2e.json', 'sim-extensions.json', 'seed-initial.json')) {
  Copy-Item -Path (Join-Path $raiz "data\$f") -Destination (Join-Path $dest 'data')
}
New-Item -ItemType Directory -Path (Join-Path $dest 'node') | Out-Null
Copy-Item -Path $node -Destination (Join-Path $dest 'node\node.exe')

if (Test-Path $salida) { Remove-Item -Path $salida -Force }
Compress-Archive -Path $dest -DestinationPath $salida
Remove-Item -Path $tmp -Recurse -Force

$mb = [math]::Round((Get-Item $salida).Length / 1MB, 1)
Write-Host "  Listo: $salida ($mb MB)"
Write-Host '  Comparta el ZIP por OneDrive / SharePoint / Teams.'
Write-Host '  Quien lo reciba: Extraer todo -> doble clic en "Iniciar simulador.bat".'
Write-Host ''
