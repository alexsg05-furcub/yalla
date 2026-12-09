import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const sources = JSON.parse(await readFile(new URL('../public/sources.json', import.meta.url), 'utf8'))
const directory = new URL('../public/audio/', import.meta.url)
await mkdir(directory, { recursive: true })
for (const resource of sources) {
  const response = await fetch(resource.url, { headers: { 'User-Agent': 'YallaEducation/1.0 (personal educational project)' } })
  if (!response.ok || !response.headers.get('content-type')?.match(/audio|ogg|octet-stream/i)) throw new Error(resource.file + ': HTTP ' + response.status)
  const data = new Uint8Array(await response.arrayBuffer())
  const signature = Buffer.from(data.subarray(0,4)).toString()
  if (!['OggS','RIFF'].includes(signature)) throw new Error(resource.file + ': formato inesperado')
  const hash = createHash('sha256').update(data).digest('hex')
  if (hash !== resource.sha256) throw new Error(resource.file + ': el archivo no coincide con el original registrado')
  await writeFile(new URL(resource.file,directory),data)
}
