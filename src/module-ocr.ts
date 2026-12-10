import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { createWorker, PSM } from 'tesseract.js'
import { mergeRows, pairLines, type Draft, type ScanLine } from './module-engine'

GlobalWorkerOptions.workerSrc=workerUrl
const assets=new URL('./ocr/',document.baseURI).href
const clean=(text:string)=>text.replace(/\s+/g,' ').trim()
async function recognize(worker:Awaited<ReturnType<typeof createWorker>>,canvas:HTMLCanvasElement,left:number,right:number):Promise<ScanLine[]>{
 const x=Math.round(canvas.width*left)
 const {data}=await worker.recognize(canvas,{rectangle:{left:x,top:0,width:Math.round(canvas.width*right)-x,height:canvas.height}},{blocks:true})
 return (data.blocks??[]).flatMap(block=>block.paragraphs.flatMap(p=>p.lines.map(line=>({text:clean(line.text),top:line.bbox.y0,bottom:line.bbox.y1,left:line.bbox.x0}))))
}
export interface PageScan { page:number; kind:string; english:string; arabic:string; image:string; notes:string[]; noteArabic?:string[] }
export async function scanModule(file:File,first:number,lastPage:number|undefined,onStatus:(text:string)=>void,signal:AbortSignal){
 const task=getDocument({data:await file.arrayBuffer(),enableXfa:false,wasmUrl:assets})
 let eng:Awaited<ReturnType<typeof createWorker>>|undefined,ara:typeof eng
 const options={workerPath:assets+'worker.min.js',corePath:assets+'tesseract-core-lstm.wasm.js',langPath:assets,cacheMethod:'none' as const,errorHandler:()=>{}}
 try {
  const pdf=await task.promise
  const last=lastPage??pdf.numPages
  if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>pdf.numPages)throw Error('El PDF tiene '+pdf.numPages+' páginas. Revisa el rango.')
  onStatus('Cargando OCR local de árabe e inglés…')
  eng=await createWorker('eng',1,options)
  ara=await createWorker('ara',1,options)
  await eng.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT})
  await ara.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT})
  const pages:PageScan[]=[],drafts:Draft[]=[]
  let kind='Fragmento'
  for(let number=first;number<=last;number++){
   if(signal.aborted)throw new DOMException('Operación cancelada','AbortError')
   onStatus('Leyendo página '+number+' de '+last+'…')
   const page=await pdf.getPage(number),viewport=page.getViewport({scale:2.4})
   const canvas=document.createElement('canvas')
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
   await page.render({canvas,viewport}).promise
   const english=await recognize(eng,canvas,.12,.54)
   const left=mergeRows(english).map(l=>l.text).join('\n')
   const heading=left.split('\n').slice(0,10).join(' ')
   if(/explanatory\s+notes/i.test(heading))kind='Explicación'
   else if(/\bdrills\b/i.test(heading))kind='Ejercicio'
   else if(/\bvocabulary\b/i.test(heading))kind='Vocabulario'
   else if(/communicative\s+exchanges/i.test(heading))kind='Diálogo'
   const arabic=await recognize(ara,canvas,.51,.93)
   const notes:string[]=[]
   const noteTops:number[]=[]
   if(kind==='Explicación'){
    const body=mergeRows(await recognize(eng,canvas,.1,.92))
    for(const line of body.filter(l=>l.top>canvas.height*.17&&l.bottom<canvas.height*.93)){
     if(/^\d{1,2}[.)]\s/.test(line.text)){notes.push(line.text);noteTops.push(line.top)}
     else if(notes.length)notes[notes.length-1]+=' '+line.text
    }
   }
   if(kind!=='Explicación')drafts.push(...pairLines(english,arabic,number,kind))
   const preview=document.createElement('canvas')
   preview.width=550;preview.height=Math.round(canvas.height*550/canvas.width)
   preview.getContext('2d')!.drawImage(canvas,0,0,preview.width,preview.height)
   const noteArabic=noteTops.map((top,i)=>arabic
    .filter(line=>line.top>=top-8&&line.top<(noteTops[i+1]??canvas.height*.93)-8)
    .sort((a,b)=>a.top-b.top)
    .map(line=>line.text).join(' '))
   pages.push({page:number,kind,notes,noteArabic,english:left,arabic:arabic.map(l=>l.text).join('\n'),image:preview.toDataURL('image/jpeg',.7)})
   canvas.width=0;page.cleanup()
  }
  return {pages,drafts}
 } finally {
  await Promise.allSettled([eng?.terminate(),ara?.terminate(),task.destroy()])
 }
}
