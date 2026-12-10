import Papa from 'papaparse'
import { z } from 'zod'
import type { Lexeme } from './content'
import { lexemeSchema } from './model'
import { allItems, db, defaults, duplicateKey, newCard, type Flashcard, type Review } from './store'
export const fields = ['arabic','spanish','latin','note','tags','audio','image'] as const
export type Field = typeof fields[number]
export type Mapping = Record<Field,string>
export interface ImportPreview { rows:Record<string,string>[]; columns:string[]; deck:string; report:string[]; assets:Map<string,Blob> }
export function plain(html:string) {
 const template=document.createElement('template')
 template.innerHTML=html.replace(/<br\s*\/?\s*>/gi,' ')
 template.content.querySelectorAll('script,style,template,iframe,object,embed,svg,form').forEach(node=>node.remove())
 return template.content.textContent?.trim()??''
}
export function guess(columns:string[]):Mapping {
 const aliases=[['arabic','árabe','arabe','front','anverso','campo 1'],['spanish','español','espanol','translation','back','reverso','campo 2'],['latin','transliteración','translit','campo 3'],['note','nota'],['tags','etiquetas'],['audio'],['image','imagen']]
 return Object.fromEntries(fields.map((key,i)=>[key,columns.find(c=>aliases[i].includes(c.toLowerCase().trim()))??(i<2?columns[i]??'':'')])) as Mapping
}
export async function inspectImport(file:File):Promise<ImportPreview> {
 const extension=file.name.split('.').pop()?.toLowerCase(), filename=file.name.replace(/\.[^.]+$/,'')
 if(extension==='apkg') return readAnki(file,filename)
 if(extension==='json'){
  const obj:unknown=JSON.parse(await file.text())
  const rows=z.array(z.record(z.string(),z.unknown())).parse(Array.isArray(obj)?obj:(obj as {items:unknown})?.items)
  const columns=[...new Set(rows.flatMap(Object.keys))]
  return {rows:rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='string'?v:Array.isArray(v)?v.join(' '):'']))),columns,deck:filename,report:[],assets:new Map()}
 }
 const parsed=Papa.parse<Record<string,string>>((await file.text()).replace(/^\uFEFF/,''),{header:true,skipEmptyLines:'greedy',delimiter:extension==='tsv'?'\t':''})
 if(!parsed.meta.fields?.length||parsed.meta.fields.length<2)throw Error('El archivo debe tener dos columnas con encabezados.')
 return {rows:parsed.data,columns:parsed.meta.fields,deck:filename,report:parsed.errors.map(e=>e.message),assets:new Map()}
}
async function readAnki(file:File,deck:string):Promise<ImportPreview> {
 const [{default:JSZip},{default:initSqlJs},{decompress},{default:wasm},{modernMediaMap}]=await Promise.all([import('jszip'),import('sql.js'),import('fzstd'),import('sql.js/dist/sql-wasm.wasm?url'),import('./anki-media')])
 const zip=await JSZip.loadAsync(await file.arrayBuffer())
 const collection=['collection.anki21b','collection.anki21','collection.anki2'].map(x=>zip.file(x)).find(Boolean)
 if(!collection)throw Error('El paquete no contiene una colección Anki compatible.')
 const data=await collection.async('uint8array')
 const sql=await initSqlJs({locateFile:()=>wasm})
 const isZstd=(bytes:Uint8Array)=>bytes[0]===0x28&&bytes[1]===0xb5&&bytes[2]===0x2f&&bytes[3]===0xfd
 const database=new sql.Database(isZstd(data)?decompress(data):data)
 const report:string[]=[]
 let rows:Record<string,string>[]
 try {
  const result=database.exec('SELECT flds, tags FROM notes')[0]
  rows=(result?.values??[]).map(([values,tags])=>Object.fromEntries([...String(values).split('\x1f').map((v,i)=>['Campo '+(i+1),v]),['tags',String(tags)]]))
 } finally {database.close()}
 const assets=new Map<string,Blob>()
 const manifest=zip.file('media')
 if(manifest){
  let filenames:Array<[string,string]>=[]
  try{
   const raw=await manifest.async('uint8array')
   filenames=isZstd(raw)?modernMediaMap(decompress(raw)):Object.entries(z.record(z.string(),z.string()).parse(JSON.parse(new TextDecoder().decode(raw))))
  }catch{report.push('No se pudo leer el índice multimedia de este APKG. Se recuperaron los campos de texto.')}
  for(const [key,name] of filenames){
   const asset=/^\d+$/.test(key)?zip.file(key):null,mime=mediaType(name)
   if(!asset||!mime){report.push('Multimedia omitido: '+name);continue}
   try{
    const bytes=await asset.async('uint8array')
    const decoded=isZstd(bytes)?decompress(bytes):bytes
    assets.set(name,new Blob([new Uint8Array(decoded)],{type:mime}))
   }catch{report.push('No se pudo leer el archivo multimedia: '+name)}
  }
 }
 report.push('Se importan notas. El historial, las plantillas y la estructura interna de Anki se omiten.')
 return {rows,columns:[...new Set(rows.flatMap(Object.keys))],deck,report,assets}
}
function mediaType(name:string){
 return ({ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',opus:'audio/ogg',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif'} as Record<string,string>)[name.split('.').at(-1)?.toLowerCase()??'']
}
export function mediaRef(value:string,kind:'audio'|'image') {
 if(kind==='audio')return value.match(/\[sound:([^\]]+)\]/i)?.[1]??''
 return value.match(/<img\s[^>]*src\s*=\s*["']([^"']+)["']/i)?.[1]??''
}
function permittedMedia(value:string|undefined) {
 return value && (/^(asset:[\w-]+|\.\/?audio\/[\w.-]+)$/.test(value)||/^data:(image\/(png|jpeg|gif|webp)|audio\/(mpeg|wav|ogg|mp4));base64,[a-z0-9+/=]+$/i.test(value)) ? value : undefined
}
export async function commitImport(preview:ImportPreview,mapping:Mapping,variant:Lexeme['variant'],level:Lexeme['level'],moduleTracks=false) {
 const rows = preview.rows
 return db.transaction('rw',db.custom,db.cards,db.assets,async()=>{
  const keys=new Set((await allItems()).map(duplicateKey))
  let imported=0, skipped=0
  for(const row of rows){
   const read=(field:Field)=>row[mapping[field]]??''
   const raw=read('arabic')+' '+read('spanish')
   const item:Lexeme={id:crypto.randomUUID(),arabic:plain(read('arabic').replace(/\[sound:[^\]]+\]/gi,'')),spanish:plain(read('spanish').replace(/\[sound:[^\]]+\]/gi,'')),latin:plain(read('latin')),note:plain(read('note')),variant,level,category:'Importada',unit:'deck:'+preview.deck,tags:plain(read('tags')).split(/\s+/).filter(Boolean)}
   if(!lexemeSchema.safeParse(item).success||keys.has(duplicateKey(item))){skipped++;continue}
   for (const type of ['audio','image'] as const) {
    const value=read(type)||mediaRef(raw,type),blob=preview.assets.get(value)
    if(!blob){const safe=permittedMedia(value);if(safe)item.media={...item.media,[type]:safe};continue}
    const id=crypto.randomUUID()
    await db.assets.put({id,blob});item.media={...item.media,[type]:'asset:'+id}
   }
   keys.add(duplicateKey(item));await db.custom.add(item);await db.cards.add(newCard(item.id));if(moduleTracks){await db.cards.add(newCard(item.id,'production'));if(item.media?.audio)await db.cards.add(newCard(item.id,'listening'))}imported++
  }
  return {imported,skipped}
 })
}
export function downloadFile(name:string,content:string,type='application/json') {
 const url=URL.createObjectURL(new Blob([content],{type})),anchor=document.createElement('a')
 anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export const exportDeck=(items:Lexeme[])=>downloadFile('yalla-anki.tsv',Papa.unparse(items.map(x=>({arabic:x.arabic,spanish:x.spanish,latin:x.latin,note:x.note??'',tags:x.tags?.join(' ')??''})),{delimiter:'\t',escapeFormulae:true}),'text/tab-separated-values')
function encodeBlob(blob:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob)})
}
function decodeBlob(data:string,type:string){return new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type})}
const studyTables = [db.custom, db.cards, db.reviews, db.attempts, db.favorites, db.assets]
async function readStudyTables() {
 const [custom,cards,reviews,attempts,favorites,assets]=await Promise.all([
  db.custom.toArray(),db.cards.toArray(),db.reviews.toArray(),db.attempts.toArray(),db.favorites.toArray(),db.assets.toArray(),
 ])
 return {custom,cards,reviews,attempts,favorites,assets}
}
export function readCloudStudy() {
 return db.transaction('r',[...studyTables,db.cloud],async()=>{
  const [{assets,...study},linked]=await Promise.all([readStudyTables(),db.cloud.get('study')])
  return {study,assets,linked}
 })
}
export async function exportBackup() {
 const data=await db.transaction('r',db.tables,async()=>({
  ...await readStudyTables(),downloads:await db.downloads.toArray(),prefs:await db.prefs.toArray(),recordings:await db.recordings.toArray(),
 }))
 const recordings=await Promise.all(data.recordings.map(async({blob,...r})=>({...r,mime:blob.type,data:await encodeBlob(blob)})))
 const assets=await Promise.all(data.assets.map(async({blob,id})=>({id,mime:blob.type,data:await encodeBlob(blob)})))
 downloadFile('yalla-copia.json',JSON.stringify({...data,recordings,assets,version:1}))
}
const serializedDate=z.string().datetime({offset:true}).transform(s=>new Date(s))
const state=z.object({due:serializedDate,stability:z.number(),difficulty:z.number(),elapsed_days:z.number().optional(),scheduled_days:z.number(),learning_steps:z.number().default(0),reps:z.number(),lapses:z.number(),state:z.number().min(0).max(3),last_review:serializedDate.optional()})
const log=z.object({rating:z.number().min(0).max(4),state:z.number().min(0).max(3),due:serializedDate,stability:z.number(),difficulty:z.number(),elapsed_days:z.number().optional(),last_elapsed_days:z.number().optional(),scheduled_days:z.number(),learning_steps:z.number().default(0),review:serializedDate})
const prefsSchema=z.object({goal:z.number().min(1).max(120),retention:z.number().min(.7).max(.99),newDaily:z.number().int().min(0).max(200),theme:z.enum(['dark','light']),translit:z.enum(['always','ask','never']),level:z.enum(['A0','A1','A2','B1','B2','C1']),focus:z.enum(['mixed','Levantino','Fusha']),gamification:z.boolean(),muted:z.boolean(),large:z.boolean(),autoplay:z.boolean(),vibration:z.boolean(),onboarded:z.boolean()}).partial()
const backup=z.object({version:z.literal(1),
 custom:z.array(lexemeSchema),cards:z.array(z.object({id:z.string(),itemId:z.string(),track:z.enum(['recognition','production','listening']),created:z.number(),suspended:z.boolean(),state})),
 reviews:z.array(z.object({id:z.number().optional(),cardId:z.string(),at:z.number(),log})),
 attempts:z.array(z.object({id:z.number().optional(),itemId:z.string(),exerciseId:z.string(),at:z.number(),correct:z.boolean().nullable(),skill:z.enum(['Vocabulario','Producción','Escucha','Lectura','Gramática','Escritura','Conversación','Pronunciación']),seconds:z.number().min(0)})),
 favorites:z.array(z.object({id:z.string()})),downloads:z.array(z.object({id:z.string(),at:z.number()})),
 prefs:z.array(z.object({id:z.string(),value:prefsSchema})),
 recordings:z.array(z.object({id:z.number().optional(),itemId:z.string(),at:z.number(),mime:z.string(),data:z.string()})),
 assets:z.array(z.object({id:z.string(),mime:z.string(),data:z.string()})).default([])
})
export const cloudStudySchema = backup.pick({version:true,custom:true,cards:true,reviews:true,attempts:true,favorites:true})
async function writeStudy(study:z.output<typeof cloudStudySchema>,assets:{id:string;blob:Blob}[]) {
 await db.custom.bulkPut(study.custom.map(x=>({...x,media:{audio:permittedMedia(x.media?.audio),image:permittedMedia(x.media?.image)}})))
 await db.cards.bulkPut(study.cards as Flashcard[]);await db.reviews.bulkPut(study.reviews as Review[]);await db.attempts.bulkPut(study.attempts)
 await db.favorites.bulkPut(study.favorites);await db.assets.bulkPut(assets)
}
export function restoreCloudStudy(study:z.output<typeof cloudStudySchema>,assets:{id:string;blob:Blob}[],owner:string,revision:string){
 return db.transaction('rw',[...studyTables,db.cloud],async()=>{
  await Promise.all(studyTables.map(table=>table.clear()))
  await writeStudy(study,assets)
  await db.cloud.put({id:'study',owner,revision})
 })
}
export async function restoreBackup(file:File){
 const parsed=backup.parse(JSON.parse(await file.text()))
 const recordings=parsed.recordings.map(({data,mime,...record})=>({...record,blob:decodeBlob(data,mime)}))
 const assets=parsed.assets.map(({data,mime,id})=>({id,blob:decodeBlob(data,mime)}))
 await db.transaction('rw',db.tables,async()=>{
  await Promise.all(db.tables.map(table=>table.clear()))
  await writeStudy(parsed,assets)
  await db.downloads.bulkPut(parsed.downloads);await db.prefs.bulkPut(parsed.prefs.map(p=>({...p,value:{...defaults,...p.value}})))
  await db.recordings.bulkPut(recordings)
 })
}
