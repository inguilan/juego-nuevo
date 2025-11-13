const fs = require('fs')
const path = require('path')

// Ruta al archivo sources.js
const sourcesPath = path.join(__dirname, '..', 'src', 'Experience', 'sources.js')
const publicRoot = path.join(__dirname, '..', 'public')

if (!fs.existsSync(sourcesPath)) {
  console.error('No se encontró sources.js en', sourcesPath)
  process.exit(1)
}

const content = fs.readFileSync(sourcesPath, 'utf8')

// Extraer todas las rutas que aparecen como "path": "..."
const pathRegex = /"path"\s*:\s*"([^"]+)"/g
let match
const paths = []
while ((match = pathRegex.exec(content)) !== null) {
  paths.push(match[1])
}

const missing = []
for (const p of paths) {
  const abs = path.join(publicRoot, p.replace(/^\//, ''))
  if (!fs.existsSync(abs)) {
    missing.push({ path: p, expected: abs })
  }
}

const modelsDir = path.join(publicRoot, 'models')
if (!fs.existsSync(modelsDir)) fs.mkdirSync(modelsDir, { recursive: true })
const outPath = path.join(modelsDir, 'missing_models_report.json')
fs.writeFileSync(outPath, JSON.stringify({ missing, count: missing.length }, null, 2), 'utf8')

console.log(`Reporte generado: ${outPath}`)
console.log(`${missing.length} recursos faltantes detectados.`)

if (missing.length > 0) {
  console.log('Primeros 20 faltantes:')
  console.log(missing.slice(0, 20).map(m => m.path).join('\n'))
}

process.exit(0)
