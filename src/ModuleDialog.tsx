import { useEffect, useRef, useState } from 'react'
import { saveLinkedCloudStudy, supabase } from './cloud-study'
import { Dialog } from './ui'
import { clipWav, decodeAudio, detectClips, newDraft, type Clip, type Draft } from './module-engine'
import { commitImport, fields, guess, type ImportPreview } from './transfer'
import type { PageScan } from './module-ocr'

const escape=(value:string)=>value.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]!))
const clock=(n:number)=>Math.floor(n/60)+':'+Math.floor(n%60).toString().padStart(2,'0')
function useUrl(blob:Blob|undefined) {
 const [url,setUrl]=useState('')
 useEffect(()=>{const next=blob?URL.createObjectURL(blob):'';setUrl(next);return()=>{if(next)URL.revokeObjectURL(next)}},[blob])
 return url
}
export function ModuleDialog({onClose}:{onClose:()=>void}) {
 const [pdf,setPdf]=useState<File>(),[tracks,setTracks]=useState<File[]>([]),[deck,setDeck]=useState(''),[first,setFirst]=useState(1),[last,setLast]=useState('')
 const [pages,setPages]=useState<PageScan[]>([]),[rows,setRows]=useState<Draft[]>([]),[selected,select]=useState(''),[shown,setShown]=useState(0),[pageView,setPageView]=useState(false)
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[cuts,setCuts]=useState<Clip[]>([]),[cursor,setCursor]=useState(0),[preview,setPreview]=useState<Blob>()
 const active=rows.find(r=>r.id===selected), page=pages.find(p=>p.page===shown)
 const player=useRef<HTMLAudioElement>(null),task=useRef<AbortController|undefined>(undefined),decoded=useRef<{file:File;pending:Promise<AudioBuffer>}|undefined>(undefined)
 const trackUrl=useUrl(active?tracks[active.track]:undefined),clipUrl=useUrl(preview)
 useEffect(()=>()=>task.current?.abort(),[])
 const update=(patch:Partial<Draft>)=>{setPreview(undefined);setRows(old=>old.map(row=>row.id===selected?{...row,...patch}:row))}
 const pick=(row:Draft)=>{select(row.id);setShown(row.page);setCuts([]);setCursor(0);setPreview(undefined)}
 const buffer=(file:File)=>{
  if(decoded.current?.file===file)return decoded.current.pending
  const pending=decodeAudio(file).catch(e=>{if(decoded.current?.file===file)decoded.current=undefined;throw e})
  decoded.current={file,pending};return pending
 }
 async function run(action:()=>Promise<void>){
  setBusy(true);setMessage('')
  try{await action()}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setMessage((e as Error).message)}
  finally{setBusy(false)}
 }
 const scan=(automatic:boolean)=>void run(async()=>{
  if(!pdf)return
  const controller=new AbortController()
  task.current=controller
  try{
   const {scanModule}=await import('./module-ocr')
   const result=await scanModule(pdf,first,last===''?undefined:Number(last),setMessage,controller.signal)
   setPages(result.pages);setRows(result.drafts);setShown(first);setPreview(undefined);setCuts([])
   if(result.drafts[0])pick(result.drafts[0]);else select('')
   if(!automatic||!result.drafts.length){
    setMessage(result.drafts.length+' candidatos. Puedes cotejarlos con el original.')
    return
   }
   const {prepareModule}=await import('./module-automatic')
   const prepared=await prepareModule(result.drafts,result.pages,tracks,setMessage,controller.signal)
   setRows(prepared)
   const matched=prepared.filter(row=>row.track>=0).length
  setMessage(prepared.length+' tarjetas listas: '+matched+' con audio y '+(prepared.length-matched)+' sin coincidencia de audio. Pulsa «Añadir a Repaso» para guardarlas en YALLA o «Exportar APKG» para llevarlas a Anki.')
  }finally{task.current=undefined}
 })
 const add=()=>{const draft=newDraft(shown||first,page?.kind);setRows(old=>[...old,draft]);pick(draft)}
 const notes=pages.flatMap(p=>p.notes.map((text,index)=>({page:p.page,index,text})))
 const ready=rows.filter(r=>r.reviewed&&r.arabic.trim()&&r.translation.trim())
 const save=(anki:boolean)=>void run(async()=>{
  setMessage(anki?'Preparando la descarga para Anki…':'Guardando el mazo en YALLA…')
  const items:ImportPreview={rows:[],columns:[...fields],deck:deck.trim()||'Módulo importado',report:[],assets:new Map()}
  for(const row of ready){
   const filename=row.track>=0?'yalla-'+row.id+'.wav':''
   const source=tracks[row.track]
   if(filename){
    if(!source||row.start.trim()===''||row.end.trim()==='')throw Error('Completa el recorte de la tarjeta de la página '+row.page+' o selecciona «Sin audio».')
    items.assets.set(filename,clipWav(await buffer(source),{start:Number(row.start),end:Number(row.end)}))
   }
   const context=[row.explanation,'Fuente: '+pdf?.name+' · pág. '+row.page+' · '+row.kind,row.original&&'Original del curso: '+row.original,source&&'Audio: '+source.name+' · '+row.start+'–'+row.end+' s'].filter(Boolean)
   items.rows.push({arabic:escape(row.arabic),spanish:escape(row.translation),latin:'',note:context.map(text=>escape(text).replaceAll('\n','<br>')).join('<br>'),tags:'modulo '+row.kind.toLowerCase(),audio:filename,image:''})
  }
  if(anki){const {exportModuleAnki}=await import('./module-anki');await exportModuleAnki(items);setMessage('Descarga del paquete de Anki iniciada. Busca el archivo .apkg en Descargas.');return}
  const result=await commitImport(items,guess(items.columns),'Levantino','A1',true)
  const saved=result.imported+' tarjetas importadas en «'+items.deck+'». '+result.skipped+' omitidas por duplicado o incompletas. Consulta el mazo en Repaso → Mazos.'
  setMessage(saved)
  if(supabase&&result.imported){
   setMessage(saved+' Comprobando la copia en la nube…')
   try{
    const synchronized=await saveLinkedCloudStudy()
    setMessage(saved+(synchronized?' Mazo guardado en la nube.':' Para guardar en la nube, abre Perfil y progreso → Cuenta y nube.'))
   }catch(error){
    const detail=error && typeof error==='object' && 'message' in error ? String(error.message) : String(error)
    setMessage(saved+' Guardado en este dispositivo. La copia en la nube no se actualizó. '+detail)
   }
  }
 })
 return <Dialog title="Importar módulo de curso" onClose={onClose} explicitClose>
  <p>Carga el PDF y las pistas. Tras generar las tarjetas, elige guardarlas en YALLA o descargar el mazo para Anki.</p>
  <fieldset className="moduleFields" disabled={busy}>
   <label className="field">PDF del módulo<input type="file" accept="application/pdf,.pdf" onChange={e=>{
    const file=e.target.files?.[0]
    setPdf(file);setDeck(file?.name.replace(/\.pdf$/i,'')??'')
    setRows([]);setPages([]);select('');setCuts([]);setPreview(undefined);setMessage('')
   }}/></label>
   <label className="field">Pistas de la lección<input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" multiple onChange={e=>{setTracks(Array.from(e.target.files??[]));setRows(old=>old.map(row=>({...row,track:-1,start:'',end:''})));setCuts([]);setPreview(undefined)}}/></label>
   <label className="field">Primera página del PDF<input type="number" min="1" value={first} onChange={e=>setFirst(+e.target.value)}/></label>
   <label className="field">Última página del PDF<input type="number" min="1" placeholder="Hasta el final" value={last} onChange={e=>setLast(e.target.value)}/></label>
   <label className="field">Nombre del mazo<input value={deck} onChange={e=>setDeck(e.target.value)}/></label>
   <button className="primary" disabled={!pdf||!tracks.length} onClick={()=>scan(true)}>Generar tarjetas automáticamente</button>
   <button className="secondary" disabled={!pdf} onClick={()=>scan(false)}>Extraer tarjetas del PDF</button>
  </fieldset>
  {message&&<p role="status">{message}</p>}
  {!!rows.length&&<div className="chiprow"><button className="primary" disabled={busy||!ready.length} onClick={()=>save(false)}>Añadir {ready.length} a Repaso</button><button className="secondary" disabled={busy||!ready.length} onClick={()=>save(true)}>Exportar APKG</button></div>}
  {!!pages.length&&<>
   <div className="chiprow"><label className="field">Página del PDF<select value={shown} onChange={e=>setShown(+e.target.value)}>{pages.map(p=><option key={p.page} value={p.page}>{p.page} · {p.kind}</option>)}</select></label><button className="secondary" onClick={()=>setPageView(v=>!v)}>{pageView?'Ocultar original':'Ver original y OCR'}</button><button className="secondary" disabled={busy} onClick={add}>Añadir tarjeta manual</button></div>
   {pageView&&page&&<details open><summary>Página {page.page}</summary><img className="modulePage" src={page.image} alt={'Página original '+page.page}/><details><summary>Texto OCR de la página</summary><pre className="moduleText">{page.english}</pre><pre className="moduleText" dir="rtl" lang="ar">{page.arabic}</pre></details></details>}
   {!!rows.length&&<label className="field">Tarjeta para revisar<select value={selected} onChange={e=>pick(rows.find(r=>r.id===e.target.value)!)}>{rows.map((r,i)=><option key={r.id} value={r.id}>{i+1}. {r.reviewed?'✓ ':''}Pág. {r.page} · {r.original||r.arabic||'Nueva tarjeta'}</option>)}</select></label>}
  </>}
  {active&&<fieldset className="moduleEditor" disabled={busy}>
   <h3>{active.kind} · página {active.page}</h3>
   {active.original&&<p lang="en">{active.original}</p>}
   <label className="field">Árabe detectado o corregido<textarea value={active.arabic} dir="rtl" lang="ar" onChange={e=>update({arabic:e.target.value,reviewed:false})}/></label>
   <label className="field">Traducción o respuesta en español<textarea value={active.translation} onChange={e=>update({translation:e.target.value,reviewed:false})}/></label>
   {!!notes.length&&<label className="field">Añadir nota OCR del PDF<select value="" onChange={e=>{if(e.target.value==='')return;const note=notes[+e.target.value];update({explanation:[active.explanation,'Nota del curso (OCR, pág. '+note.page+'): '+note.text].filter(Boolean).join('\n'),reviewed:false})}}><option value="">Selecciona una nota para cotejar</option>{notes.map((note,i)=><option key={note.page+':'+note.index} value={i}>Pág. {note.page} · {note.text.slice(0,88)}</option>)}</select></label>}
   <label className="field">Explicación o nota<textarea value={active.explanation} onChange={e=>update({explanation:e.target.value,reviewed:false})}/></label>
   {!!tracks.length&&<label className="field">Pista para el recorte<select value={active.track} onChange={e=>{update({track:+e.target.value,start:'',end:'',reviewed:false});setCuts([]);setCursor(0)}}><option value={-1}>Sin audio</option>{tracks.map((f,i)=><option key={i} value={i}>{f.name}</option>)}</select></label>}
   {trackUrl&&tracks[active.track]&&<>
    <audio key={trackUrl} className="moduleAudio" controls preload="metadata" src={trackUrl} ref={player}/>
    <div className="chiprow"><button className="secondary" onClick={()=>update({start:(player.current?.currentTime??0).toFixed(2),reviewed:false})}>Marcar inicio</button><button className="secondary" onClick={()=>update({end:(player.current?.currentTime??0).toFixed(2),reviewed:false})}>Marcar fin</button><button className="secondary" onClick={()=>void run(async()=>{const b=await buffer(tracks[active.track]);const found=detectClips(b.getChannelData(0),b.sampleRate);setCuts(found);setCursor(player.current?.currentTime??0);setMessage(found.length+' fragmentos sugeridos por pausas. Escucha antes de asignarlos.')})}>Detectar pausas</button></div>
    {!!cuts.length&&<label className="field">Sugerencias de corte<select value="" onChange={e=>{const c=cuts[+e.target.value];if(c)update({start:c.start.toFixed(2),end:c.end.toFixed(2),reviewed:false})}}><option value="">Elegir fragmento</option>{cuts.map((c,i)=>c.end>=cursor-1&&<option key={i} value={i}>{clock(c.start)} · {c.start.toFixed(2)} – {c.end.toFixed(2)} s</option>)}</select></label>}
    <div className="moduleFields"><label className="field">Inicio (segundos)<input type="number" min="0" step=".01" value={active.start} onChange={e=>update({start:e.target.value,reviewed:false})}/></label><label className="field">Fin (segundos)<input type="number" min="0" step=".01" value={active.end} onChange={e=>update({end:e.target.value,reviewed:false})}/></label></div>
    <button className="secondary" disabled={!active.start||!active.end} onClick={()=>void run(async()=>{player.current?.pause();setPreview(clipWav(await buffer(tracks[active.track]),{start:+active.start,end:+active.end}))})}>Escuchar recorte</button>
    {clipUrl&&<audio className="moduleAudio" controls autoPlay src={clipUrl}/>}
   </>}
   <label className="inline moduleConfirm"><input type="checkbox" checked={active.reviewed} onChange={e=>update({reviewed:e.target.checked})}/> Confirmar esta tarjeta</label>
  </fieldset>}
 </Dialog>
}
