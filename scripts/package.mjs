import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import JSZip from 'jszip'
import packageManifest from '../package.json' with { type: 'json' }

const manifest = Object.keys(packageManifest.dependencies)
const installed = await readdir('node_modules')
const thirdParty = [...manifest, 'scheduler', 'dexie-react-hooks', 'tesseract.js-core', ...installed.filter(name => name.startsWith('workbox-'))]
const zip = new JSZip()
const project = zip.folder('yalla')
let licenses = '# Avisos de terceros\n\n'
for (const name of new Set(thirdParty)) {
  const root = join('node_modules', name)
  const metadata = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const files = (await readdir(root)).filter(filename => /^(LICENSE|NOTICE|COPYING|OFL)([.-].*)?$/i.test(filename))
  licenses += `## ${name} ${metadata.version}\n\n${metadata.license || 'Consulta el texto de licencia.'}\n\n`
  for (const file of files) {
    licenses += `### ${file}\n\n${await readFile(join(root, file), 'utf8')}\n\n`
  }
}
async function include(path) {
  const files = await readdir(path, { withFileTypes: true })
  for (const file of files) {
    const location = join(path, file.name)
    if (location === 'dist/yalla-proyecto.zip' || location === 'public/ocr') continue
    if (file.isDirectory()) await include(location)
    else if (file.isFile()) project.file(location, await readFile(location))
  }
}
const documentation = ['README.md', 'ESTADO.md', 'FUENTES.md']
for (const file of documentation) await writeFile(join('dist', file), await readFile(file))
await writeFile('dist/TERCEROS.md', licenses)
for (const file of [...documentation, '.gitignore', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts', 'playwright.config.ts']) {
  project.file(file, await readFile(file))
}
for (const directory of ['src', 'public', 'scripts', 'tests', 'dist']) await include(directory)
await writeFile('dist/yalla-proyecto.zip', await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
