import { decodeAudio, detectClips, type Draft } from './module-engine'
import { matchAudio, matchingNotes, type Transcript } from './module-match'
import type { ModelRequest, ModelResponse } from './module-models.worker'
import type { PageScan } from './module-ocr'

export async function prepareModule(
 rows: Draft[], pages: PageScan[], tracks: File[],
 onStatus: (message: string) => void, signal: AbortSignal,
) {
 if (!rows.length) return rows
 const worker = new Worker(new URL('./module-models.worker.ts', import.meta.url), {type:'module'})
 const request = (data: ModelRequest, transfer: Transferable[] = []) => new Promise<ModelResponse>((resolve, reject) => {
  signal.throwIfAborted()
  signal.addEventListener('abort', () => reject(signal.reason), {once:true, signal: lifetime.signal})
  worker.onmessage = ({data}: MessageEvent<ModelResponse>) => {
   if ('error' in data) reject(Error(data.error))
   else resolve(data)
  }
  worker.onerror = event => reject(Error(event.message || 'Falló el modelo local.'))
  worker.onmessageerror = () => reject(Error('No se pudo leer la respuesta del modelo local.'))
  worker.postMessage(data, transfer)
 })
 const lifetime = new AbortController()
 try {
  const transcripts: Transcript[] = []
  for (const [track, file] of tracks.entries()) {
   signal.throwIfAborted()
   onStatus(`Transcribiendo pista ${track + 1} de ${tracks.length}: ${file.name}. La primera vez se descarga el modelo.`)
   const buffer = await decodeAudio(file)
   const audio = new Float32Array(buffer.length)
   for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < audio.length; i++) audio[i] += samples[i] / buffer.numberOfChannels
   }
   const clips = detectClips(audio, buffer.sampleRate)
   const response = await request({audio}, [audio.buffer])
   if ('words' in response) transcripts.push({track, duration:buffer.duration, words:response.words, clips})
  }
  const prepared = rows.map(row => ({...row, ...matchAudio(row.arabic, transcripts), explanation:matchingNotes(row, pages)}))
  const texts = [...new Set(prepared.flatMap(row => [row.original, row.explanation]).filter(Boolean))]
  onStatus('Traduciendo las respuestas y explicaciones al español…')
  const response = await request({texts})
  const translated = new Map(texts.map((text, i) => [text, 'translations' in response ? response.translations[i] : text]))
  return prepared.map(row => ({
   ...row, translation:translated.get(row.original) || row.original,
   explanation:translated.get(row.explanation) || row.explanation, reviewed:true,
  }))
 } finally {
  lifetime.abort()
  worker.terminate()
 }
}
