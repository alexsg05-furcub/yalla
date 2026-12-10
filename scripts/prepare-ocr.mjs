import { copyFile, mkdir } from 'node:fs/promises'

await mkdir('public/ocr', { recursive: true })
for (const language of ['ara', 'eng']) {
  await copyFile(`node_modules/@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`, `public/ocr/${language}.traineddata.gz`)
}
await copyFile('node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js','public/ocr/tesseract-core-lstm.wasm.js')
await copyFile('node_modules/tesseract.js/dist/worker.min.js','public/ocr/worker.min.js')
for (const file of ['jbig2.wasm','jbig2_nowasm_fallback.js','openjpeg.wasm','openjpeg_nowasm_fallback.js','qcms_bg.wasm','LICENSE_JBIG2','LICENSE_PDFJS_JBIG2','LICENSE_OPENJPEG','LICENSE_PDFJS_OPENJPEG','LICENSE_QCMS','LICENSE_PDFJS_QCMS']) {
  await copyFile('node_modules/pdfjs-dist/wasm/'+file,'public/ocr/'+file)
}
