import { env, pipeline } from '@huggingface/transformers'
import type { TimedWord } from './module-match'

env.allowLocalModels = false
env.backends.onnx.wasm!.numThreads = 1

export type ModelRequest = {audio: Float32Array} | {texts: string[]}
export type ModelResponse = {words: TimedWord[]} | {translations: string[]} | {error: string}

let speech: ReturnType<typeof loadSpeech> | undefined
let translation: ReturnType<typeof loadTranslation> | undefined
const loadSpeech = () => pipeline('automatic-speech-recognition', 'Xenova/whisper-small', {device:'wasm', dtype:'q8'})
const loadTranslation = () => pipeline('translation', 'Xenova/opus-mt-en-es', {device:'wasm', dtype:'q8'})

self.onmessage = async ({data}: MessageEvent<ModelRequest>) => {
 try {
  if ('audio' in data) {
   const transcribe = await (speech ??= loadSpeech())
   const output = await transcribe(data.audio, {
    language: 'arabic', task: 'transcribe', return_timestamps: 'word',
    chunk_length_s: 15, stride_length_s: 2, no_repeat_ngram_size: 4, max_new_tokens: 96,
   })
   const result = Array.isArray(output) ? output[0] : output
   const words = (result.chunks ?? []).flatMap(({text, timestamp: [start, end]}) =>
    start != null && end != null && Number.isFinite(start) && Number.isFinite(end) && end > start
     ? [{text, start, end}] : [])
   self.postMessage({words} satisfies ModelResponse)
  } else {
   await (await speech)?.dispose()
   speech = undefined
   const translate = await (translation ??= loadTranslation())
   const translations: string[] = []
   for (const text of data.texts) {
    const result = await translate(text)
    const item = result[0]
    translations.push((Array.isArray(item) ? item[0] : item)?.translation_text?.trim() || text)
   }
   self.postMessage({translations} satisfies ModelResponse)
  }
 } catch (error) {
  self.postMessage({error: error instanceof Error ? error.message : String(error)} satisfies ModelResponse)
 }
}
