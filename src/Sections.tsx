import { CloudAccount } from './CloudAccount'
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, CircleHelp, ClipboardList, Download, Ear, FileUp, FolderOpen, Headphones, History, Layers3, LibraryBig, MapPin, Mic, Plus, Search, ShieldCheck, Target } from 'lucide-react'
import { alphabet, units, type Lexeme } from './content'
import { Arabic, AudioTools, Dialog } from './ui'
import { RatingButtons, ratings } from './Activity'
import { ActivityCard } from './Activity'
import { makeActivity } from './engine'
import { addCard, cardId, dayStart, db, duplicateKey, isDue, rateCard, resetCard, reviewQueue, saveSettings, skills, type Attempt, type Flashcard, type Review, type Settings } from './store'
import { commitImport, exportBackup, exportDeck, fields, guess, inspectImport, restoreBackup, type ImportPreview, type Mapping } from './transfer'
import { play, stopAudio } from './audio'
import { Reading, readings } from './Reading'

export type Section = 'feed'|'curso'|'repaso'|'biblioteca'|'perfil'
export const levels:Lexeme['level'][]=['A0','A1','A2','B1','B2','C1']
export type OpenModal = 'settings'|'import'|'module'|'new'|'resources'|'downloads'|'onboarding'
export interface Data {items:Lexeme[];cards:Flashcard[];attempts:Attempt[];reviews:Review[];favorites:Set<string>;downloads:Set<string>;settings:Settings}
export function SectionTitle({label,title,description,action}:{label:string;title:string;description:string;action?:ReactNode}) {
 return <div className="pageTitle"><div><span className="eyebrow">{label}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>
}
const unitIcons = [MessageIcon,BookOpen,Mic,Headphones,LibraryBig,MapPin,ClipboardList]
function MessageIcon({size}:{size?:number}){return <CircleHelp size={size}/>}
export function Course({data,onStart,onDownload}:{data:Data;onStart:(unit:string)=>void;onDownload:(id:string)=>Promise<void>}) {
 const [level,setLevel]=useState<Lexeme['level']>(data.settings.level)
 const [story,setStory]=useState<string>()
 const [message,setMessage]=useState('')
 const download=async(id:string)=>{try{await onDownload(id);setMessage('Unidad disponible sin conexión.')}catch(e){setMessage((e as Error).message)}}
 return <div className="pageInner">
  <SectionTitle label="TU ITINERARIO" title="Curso de árabe" description="Practica levantino conversacional y lectura en Fusha a tu ritmo."/>
  <div className="tabs" aria-label="Nivel">{levels.map(l=><button key={l} className={l===level?'selected':''} onClick={()=>setLevel(l)}>{l}</button>)}</div>
  <div className="stack">{units.filter(u=>u.level===level).map(u=>{
   const UnitIcon=unitIcons[units.findIndex(x=>x.id===u.id)]??BookOpen
   const items=data.items.filter(x=>x.unit===u.id), practiced=new Set(data.attempts.filter(x=>x.correct!==false).map(x=>x.itemId))
   const done=items.filter(x=>practiced.has(x.id)).length
   return <div className="rowCard" key={u.id}><button className="rowMain" onClick={()=>onStart(u.id)}><span className="glyph"><UnitIcon size={21}/></span><span className="rowCopy"><small>{u.variant} · {u.level}</small><strong>{u.title}</strong><span>{u.description}</span></span><ChevronRight size={20}/></button><div className="rowMeta"><span>{done}/{items.length} fichas practicadas</span><span className="inline">{readings[u.id]&&<button className="bare" onClick={()=>setStory(u.id)}><BookOpen size={15}/> Microhistoria</button>}<button className="bare" onClick={()=>void download(u.id)}>{data.downloads.has(u.id)?<Check size={16}/>:<ArrowDownToLine size={16}/>} {data.downloads.has(u.id)?'Descargada':'Descargar'}</button></span></div></div>
  })}</div>
  {!units.some(u=>u.level===level)&&<div className="empty"><BookOpen size={28}/><h2>Contenido en preparación</h2><p>Este nivel se puede ampliar mediante mazos personales.</p></div>}
  {level==='A2'&&<p className="muted">El módulo de consulta es educativo. Para interpretar en una consulta real, recurre a un intérprete sanitario cualificado cuando sea necesario.</p>}
  {message&&<p role="status">{message}</p>}
  {story&&<Reading unit={story} data={data} onClose={()=>{stopAudio();setStory(undefined)}}/>}
 </div>
}
export function ReviewPage({data,open,detail}:{data:Data;open:(modal:OpenModal)=>void;detail:(id:string)=>void}) {
 const [mode,setMode]=useState<'due'|'all'|'history'>('due'),[deck,setDeck]=useState(''),[revealed,setRevealed]=useState(''),[busy,setBusy]=useState(false),[rated,setRated]=useState(0)
 const [clock,setClock]=useState(Date.now()),[started,setStarted]=useState(Date.now())
 useEffect(()=>{const interval=setInterval(()=>setClock(Date.now()),15000);return()=>clearInterval(interval)},[])
 const map=new Map(data.items.map(x=>[x.id,x]))
 const queue=reviewQueue(data.cards.filter(x=>map.has(x.itemId)),data.reviews,data.settings,clock)
 const filter=(x:Flashcard)=>!deck||map.get(x.itemId)?.unit===deck
 const first=queue.find(filter),item=first?map.get(first.itemId):undefined
 useEffect(()=>{setStarted(Date.now())},[first?.id])
 const doRate=async(rating:typeof ratings[number][0])=>{
  if(!first||busy)return
  setBusy(true)
  try{await rateCard(first.itemId,first.track,rating,data.settings.retention);await db.attempts.add({itemId:first.itemId,exerciseId:'fsrs:'+first.track,skill:first.track==='listening'?'Escucha':first.track==='production'?'Producción':'Vocabulario',at:Date.now(),correct:null,seconds:Math.max(1,Math.min(90,Math.round((Date.now()-started)/1000)))});setRated(x=>x+1);setRevealed('');setClock(Date.now())}finally{setBusy(false)}
 }
 return <div className="pageInner"><SectionTitle label="REPETICIÓN ESPACIADA" title="Repaso" description="Vuelve a cada tarjeta cuando toca según FSRS." action={<button className="secondary" onClick={()=>open('new')}><Plus size={17}/> Nueva tarjeta</button>}/>
  <div className="statStrip"><div><strong>{queue.length}</strong><span>Pendientes</span></div><div><strong>{data.cards.filter(c=>c.state.reps>0).length}</strong><span>Practicadas</span></div><div><strong>{data.cards.filter(c=>c.suspended).length}</strong><span>Suspendidas</span></div></div>
  <div className="tabs"><button className={mode==='due'?'selected':''} onClick={()=>setMode('due')}>Pendientes</button><button className={mode==='all'?'selected':''} onClick={()=>setMode('all')}>Mazos</button><button className={mode==='history'?'selected':''} onClick={()=>setMode('history')}>Historial</button></div>
  {mode!=='history'&&<label className="field compact">Mazo<select value={deck} onChange={e=>setDeck(e.target.value)}><option value="">Todos</option>{[...new Set(data.cards.map(c=>map.get(c.itemId)?.unit).filter((x):x is string=>!!x))].map(u=><option value={u} key={u}>{units.find(x=>x.id===u)?.title??u.replace('deck:','')}</option>)}</select></label>}
  {mode==='due'&&(item&&first?<div className="reviewBox" key={first.id}>
   {first.track==='listening'&&revealed!==first.id?<AudioTools item={item} settings={data.settings}/>:first.track==='production'&&revealed!==first.id?<h2>{item.spanish}</h2>:<Arabic className="bigArabic">{item.arabic}</Arabic>}
   {first.track!=='listening'&&first.track!=='production'&&<AudioTools item={item} settings={data.settings}/>}
   {revealed===first.id?<><p className="answer">{first.track==='production'?<Arabic>{item.arabic}</Arabic>:item.spanish}</p><RatingButtons onRate={r=>void doRate(r)}/></>:<button className="primary" onClick={()=>setRevealed(first.id)}>Mostrar respuesta</button>}
  </div>:<div className="empty"><Layers3 size={29}/><h2>{rated?'Repaso al día':'Aquí aparecerán tus repasos'}</h2><p>{rated?'Las tarjetas volverán cuando llegue su próxima fecha.':'Valora una ficha del feed o añade una tarjeta desde la biblioteca.'}</p><button className="secondary" onClick={()=>open('import')}><FileUp size={17}/> Importar mazo</button></div>)}
  {mode==='all'&&<div className="stack"><div className="inline"><button className="secondary" onClick={()=>open('import')}><FileUp size={16}/> Importar</button><button className="secondary" onClick={()=>exportDeck(data.items.filter(x=>x.unit.startsWith('deck:')&&(!deck||deck===x.unit)))}><Download size={16}/> Exportar TSV</button></div>{data.cards.filter(filter).map(c=>{const x=map.get(c.itemId);return x&&<div className="listRow" key={c.id}><button className="bare lexLabel" onClick={()=>detail(x.id)}><Arabic>{x.arabic}</Arabic> {x.spanish}</button><span className="rowDate">{c.suspended?'Suspendida':new Date(c.state.due).toLocaleDateString('es')}</span><button className="chip" onClick={()=>void db.cards.update(c.id,{suspended:!c.suspended})}>{c.suspended?'Reactivar':'Suspender'}</button><button className="chip" onClick={()=>{if(confirm('¿Reiniciar el historial de esta tarjeta?'))void resetCard(c.id)}}>Reiniciar</button></div>})}{!data.cards.length&&<p className="muted">Todavía no hay tarjetas en tus mazos.</p>}</div>}
  {mode==='history'&&<div className="stack">{[...data.reviews].reverse().slice(0,80).map(r=><div key={r.id} className="listRow"><span>{map.get(data.cards.find(c=>c.id===r.cardId)?.itemId??'')?.spanish??'Tarjeta'} · {ratings.find(x=>x[0]===r.log.rating)?.[1]}</span><small>{new Date(r.at).toLocaleString('es')}</small></div>)}{!data.reviews.length&&<p className="muted">Aún no hay repasos registrados.</p>}</div>}
 </div>
}
export function Library({data,onlyFav,open,detail,onStart}:{data:Data;onlyFav:boolean;open:(modal:OpenModal)=>void;detail:(id:string)=>void;onStart:(id:string)=>void}) {
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(onlyFav?'Favoritos':'Todas'),[variant,setVariant]=useState(''),[unit,setUnit]=useState(''),[level,setLevel]=useState('')
 useEffect(()=>{setFilter(onlyFav?'Favoritos':'Todas')},[onlyFav])
 const clean=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
 const options=['Todas','Favoritos','Alfabeto','Mazos','Audios','Practicadas','Difíciles']
 const displayed=data.items.filter(x=>(!variant||x.variant===variant)&&(!level||x.level===level)&&(!unit||x.unit===unit)&&(
  filter==='Todas'?x.category!=='Letra':filter==='Favoritos'?data.favorites.has(x.id):filter==='Alfabeto'?x.category==='Letra':
  filter==='Mazos'?x.unit.startsWith('deck:'):filter==='Audios'?!!x.media?.audio:filter==='Practicadas'?data.attempts.some(a=>a.itemId===x.id):data.cards.some(c=>c.itemId===x.id&&(c.state.lapses>0||c.state.difficulty>=7)))
 &&(!query||clean([x.arabic,x.spanish,x.latin].join(' ')).includes(clean(query.trim()))))
 return <div className="pageInner"><SectionTitle label="TU COLECCIÓN" title="Biblioteca" description="Busca palabras, explora el alfabeto y edita tus tarjetas." action={<button className="secondary" onClick={()=>open('import')}><FileUp size={16}/> Importar</button>}/>
  <div className="search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar en árabe, español o transliteración" aria-label="Buscar palabras"/></div>
  <div className="chiprow libraryTabs">{options.map(f=><button key={f} className={'chip '+(filter===f?'chosen':'')} onClick={()=>setFilter(f)}>{f}</button>)}</div>
  <div className="filters"><select aria-label="Variante" value={variant} onChange={e=>setVariant(e.target.value)}><option value="">Todas las variantes</option>{['Levantino','Fusha','Compartida'].map(v=><option key={v}>{v}</option>)}</select><select aria-label="Nivel" value={level} onChange={e=>setLevel(e.target.value)}><option value="">Todos los niveles</option>{levels.map(l=><option key={l}>{l}</option>)}</select><select aria-label="Unidad" value={unit} onChange={e=>setUnit(e.target.value)}><option value="">Todas las unidades</option>{units.map(u=><option key={u.id} value={u.id}>{u.title}</option>)}</select></div>
  {filter==='Alfabeto'&&<div className="inline"><button className="secondary" onClick={()=>onStart('alfabeto')}>Practicar trazos <ArrowRight size={16}/></button><small>Vocales breves: fatḥa َ, ḍamma ُ, kasra ِ. La shadda ّ duplica la consonante.</small></div>}
  <div className={'libraryGrid '+(filter==='Alfabeto'?'alphabetGrid':'')}>{displayed.map(x=><button className="lexTile" key={x.id} onClick={()=>detail(x.id)}><Arabic>{x.arabic}</Arabic><strong>{x.spanish}</strong>{filter!=='Alfabeto'&&<small>{x.variant} · {x.level}</small>}</button>)}</div>
  {!displayed.length&&<div className="empty"><Search size={24}/><h2>Sin resultados</h2><p>Prueba otra búsqueda o cambia los filtros.</p></div>}
  <button className="bare" onClick={()=>open('resources')}><FolderOpen size={16}/> Fuentes y licencias</button>
 </div>
}
export function studySummary(attempts:Attempt[]) {
 const today=dayStart(),now=new Date(),days=Array.from({length:7},(_,i)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()-6+i))
 const week=days.map((date,i)=>{const start=+date,end=i<6?+days[i+1]:Date.now()+1;return {date,seconds:attempts.filter(a=>a.at>=start&&a.at<end).reduce((n,a)=>n+a.seconds,0)}})
 const seen=new Set(attempts.map(a=>dayStart(new Date(a.at))))
 let streak=0
 for(let n=seen.has(today)?0:1;;n++){const date=+new Date(now.getFullYear(),now.getMonth(),now.getDate()-n);if(!seen.has(date))break;streak++}
 const seconds=attempts.filter(a=>a.at>=today).reduce((n,a)=>n+a.seconds,0)
 const measured=attempts.filter(a=>a.correct!==null)
 return {week,streak,seconds,accuracy:measured.length?Math.round(100*measured.filter(a=>a.correct).length/measured.length):null}
}
export function Profile({data,open}:{data:Data;open:(dialog:OpenModal)=>void}) {
 const stats=studySummary(data.attempts)
 const [range,setRange]=useState(7),[size,setSize]=useState('Calculando…'),[notice,setNotice]=useState('')
 useEffect(()=>{void navigator.storage?.estimate().then(x=>setSize(Math.round((x.usage??0)/1024)+' KB en este navegador')).catch(()=>setSize('Espacio no disponible'))},[data.downloads.size])
 const now=new Date(),start=+new Date(now.getFullYear(),now.getMonth(),now.getDate()-range+1),recent=data.attempts.filter(a=>a.at>=start)
 const completed=units.filter(u=>{const entries=data.items.filter(x=>x.unit===u.id);return entries.length&&entries.every(x=>data.attempts.some(a=>a.itemId===x.id&&a.correct!==false))}).length
 return <div className="pageInner"><SectionTitle label="TU APRENDIZAJE" title="Perfil y progreso" description="Consulta tus prácticas, tu actividad y tus preferencias." action={<button className="secondary" onClick={()=>open('settings')}>Ajustes</button>}/>
  <div className="statStrip"><div><strong>{Math.round(data.attempts.reduce((n,a)=>n+a.seconds,0)/60)} min</strong><span>Práctica estimada</span></div><div><strong>{stats.accuracy===null?'—':stats.accuracy+'%'}</strong><span>Aciertos registrados</span></div><div><strong>{completed}/{units.length}</strong><span>Unidades practicadas</span></div></div>
  <div className="rowCard statsPanel"><div className="panelHeading"><h2>Competencias</h2><select aria-label="Periodo" value={range} onChange={e=>setRange(+e.target.value)}><option value={7}>7 días</option><option value={30}>30 días</option></select></div>{skills.map(s=>{const n=recent.filter(a=>a.skill===s).length;return <div className="skillRow" key={s}><span>{s}</span><progress max={Math.max(1,recent.length)} value={n}/><strong>{n}</strong></div>})}</div>
  <div className="rowCard statsPanel"><div className="panelHeading"><h2>Actividad semanal</h2><CalendarDays size={20}/></div><div className="weekChart">{stats.week.map(({date,seconds})=><div key={+date}><div style={{height:Math.min(100,8+seconds/5)+'px'}} className={seconds?'done':''}/><small>{date.toLocaleDateString('es',{weekday:'short'})}</small></div>)}</div></div>
  <div className="rowCard statsPanel"><div className="panelHeading"><h2>Errores recientes</h2><History size={19}/></div>{data.attempts.filter(a=>a.correct===false).slice(-5).reverse().map(a=><p key={a.id}>{data.items.find(x=>x.id===a.itemId)?.spanish??a.itemId} · {a.skill}</p>)}{!data.attempts.some(a=>a.correct===false)&&<p className="muted">Todavía no hay errores registrados.</p>}</div>
  <CloudAccount/>
  <div className="rowCard statsPanel"><div className="panelHeading"><h2>Datos y descargas</h2><ShieldCheck size={18}/></div><p className="muted">{size}. El navegador puede borrar el almacenamiento local. Guarda una copia para conservar tu progreso.</p><div className="chiprow"><button className="secondary" onClick={()=>void exportBackup().then(()=>setNotice('Copia exportada.')).catch(()=>setNotice('No se pudo crear la copia.'))}><Download size={17}/> Exportar copia</button><label className="secondary fileButton"><FileUp size={17}/> Restaurar copia<input type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f||!confirm('¿Sustituir los datos locales con esta copia?'))return;try{await restoreBackup(f);setNotice('Copia restaurada.')}catch{setNotice('No se pudo restaurar esta copia.')}}}/></label><button className="secondary" onClick={()=>open('downloads')}>Descargas</button><button className="bare danger" onClick={async()=>{if(confirm('¿Eliminar permanentemente tus tarjetas, grabaciones, ajustes e historial?')){await db.transaction('rw',db.tables,()=>Promise.all(db.tables.map(t=>t.clear())));setNotice('Datos personales eliminados.')}}}>Borrar datos personales</button></div>{notice&&<p role="status">{notice}</p>}</div>
 </div>
}
export function ItemDialog({item,data,onClose}:{item:Lexeme;data:Data;onClose:()=>void}) {
 const [message,setMessage]=useState(''),[editing,setEditing]=useState(false),[draft,setDraft]=useState(item)
 const custom=item.unit.startsWith('deck:')
 const letter=alphabet.find(x=>item.category==='Letra'&&x.letter===item.arabic)
 return <Dialog title="Ficha lingüística" onClose={onClose}><div className="detailHero"><span className="variant"><i/>{item.variant}</span><Arabic className="bigArabic">{item.arabic}</Arabic><span>{item.latin}</span><h3>{item.spanish}</h3></div>
  {item.note&&<p>{item.note}</p>}{item.example&&<p><Arabic>{item.example.arabic}</Arabic> · {item.example.spanish}</p>}
  {letter&&<div className="chiprow">{[[letter.letter,'Aislada'],[letter.initial,'Inicial'],[letter.middle,'Media'],[letter.final,'Final']].map(([v,n])=><span className="chip" key={n}>{n} <Arabic>{v}</Arabic></span>)}</div>}
  <AudioTools item={item} settings={data.settings} expanded/>
  <div className="chiprow">{(['recognition','production','listening'] as const).filter(t=>t!=='listening'||item.media?.audio).map(t=><button className="secondary" key={t} disabled={data.cards.some(c=>c.id===cardId(item.id,t))} onClick={async()=>{await addCard(item.id,t);setMessage('Tarjeta añadida al repaso.')}}><Plus size={15}/> {t==='recognition'?'Reconocer':t==='production'?'Producir':'Escuchar'}</button>)}</div>
  {custom&&<button className="bare" onClick={()=>setEditing(x=>!x)}>Editar tarjeta</button>}
  {editing&&<form className="stack" onSubmit={async e=>{e.preventDefault();if(data.items.some(x=>x.id!==draft.id&&duplicateKey(draft)===duplicateKey(x))){setMessage('Ya existe una tarjeta igual.');return}await db.custom.put(draft);setEditing(false);setMessage('Cambios guardados.')}}>
   <label className="field">Árabe<input dir="rtl" required value={draft.arabic} onChange={e=>setDraft({...draft,arabic:e.target.value})}/></label><label className="field">Traducción<input required value={draft.spanish} onChange={e=>setDraft({...draft,spanish:e.target.value})}/></label><label className="field">Transliteración<input value={draft.latin} onChange={e=>setDraft({...draft,latin:e.target.value})}/></label><button className="primary">Guardar cambios</button>
  </form>}
  {message&&<p role="status">{message}</p>}
 </Dialog>
}
export function SettingsDialog({settings,initial,onClose}:{settings:Settings;initial:boolean;onClose:()=>void}) {
 const [draft,setDraft]=useState(settings)
 const patch=<K extends keyof Settings>(key:K,value:Settings[K])=>setDraft(d=>({...d,[key]:value}))
 const submit=async()=>{await saveSettings({...draft,onboarded:true});onClose()}
 return <Dialog title={initial?'Prepara tu aprendizaje':'Ajustes'} onClose={onClose}>
  {initial&&<p>Elige por dónde empezar. Puedes cambiarlo cuando quieras.</p>}
  <form className="settingsForm" onSubmit={e=>{e.preventDefault();void submit()}}>
   <label className="field">Nivel actual<select value={draft.level} onChange={e=>patch('level',e.target.value as Settings['level'])}>{levels.map(l=><option key={l}>{l}</option>)}</select></label>
   <label className="field">Variante del feed<select value={draft.focus} onChange={e=>patch('focus',e.target.value as Settings['focus'])}><option value="mixed">Levantino y Fusha</option><option>Levantino</option><option>Fusha</option></select></label>
   <label className="field">Minutos diarios<input type="number" min="1" max="120" required value={draft.goal||''} onChange={e=>patch('goal',+e.target.value)}/></label>
   <label className="field">Transliteración<select value={draft.translit} onChange={e=>patch('translit',e.target.value as Settings['translit'])}><option value="always">Siempre</option><option value="ask">Al solicitarla</option><option value="never">Ocultar</option></select></label>
   {!initial&&<><label className="field">Retención FSRS (%)<input type="number" min="70" max="99" required value={Math.round(draft.retention*100)||''} onChange={e=>patch('retention',+e.target.value/100)}/></label><label className="field">Tarjetas nuevas por día<input type="number" min="0" max="200" required value={draft.newDaily} onChange={e=>patch('newDaily',+e.target.value)}/></label><label className="field">Apariencia<select value={draft.theme} onChange={e=>patch('theme',e.target.value as Settings['theme'])}><option value="dark">Oscura</option><option value="light">Clara</option></select></label></>}
   <div className="switches">{([['muted','Silenciar audio'],['autoplay','Reproducir audio automáticamente'],['vibration','Vibración en las respuestas'],['large','Texto grande'],['gamification','Mostrar racha y experiencia']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={draft[key]} onChange={e=>patch(key,e.target.checked)}/>{label}</label>)}</div>
   <button className="primary">{initial?'Empezar a estudiar':'Guardar ajustes'}</button>
  </form>
 </Dialog>
}
export function ImportDialog({onClose,onModule}:{onClose:()=>void;onModule:()=>void}) {
 const [preview,setPreview]=useState<ImportPreview>(),[mapping,setMapping]=useState<Mapping>(),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[variant,setVariant]=useState<Lexeme['variant']>('Levantino'),[level,setLevel]=useState<Lexeme['level']>('A0')
 const load=async(file:File)=>{setBusy(true);setMessage('');setPreview(undefined);try{const p=await inspectImport(file);setPreview(p);setMapping(guess(p.columns))}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 const commit=async()=>{if(!preview||!mapping)return;setBusy(true);try{const result=await commitImport(preview,mapping,variant,level);setMessage([result.imported+' importadas · '+result.skipped+' omitidas (vacías o duplicadas).',...preview.report].join(' '));setPreview(undefined)}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 return <Dialog title="Importar mazo" onClose={onClose}><button className="secondary" onClick={onModule}><BookOpen size={16}/> Importar módulo (PDF y audio)</button><p>Formatos CSV, TSV, JSON y APKG. Selecciona qué campo corresponde a cada dato.</p>
  <label className="dropButton"><FileUp size={20}/> Elegir archivo<input type="file" accept=".csv,.tsv,.json,.apkg" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void load(f)}}/></label>
  {preview&&mapping&&<><p>{preview.rows.length} notas en {preview.deck}</p><div className="settingsForm">{fields.map((key,i)=><label className="field" key={key}>{['Árabe','Español','Transliteración','Nota','Etiquetas','Audio','Imagen'][i]}<select value={mapping[key]} onChange={e=>setMapping({...mapping,[key]:e.target.value})}><option value="">Omitir</option>{preview.columns.map(column=><option key={column}>{column}</option>)}</select></label>)}
   <label className="field">Variante<select value={variant} onChange={e=>setVariant(e.target.value as Lexeme['variant'])}><option>Levantino</option><option>Fusha</option><option>Compartida</option></select></label>
   <label className="field">Nivel<select value={level} onChange={e=>setLevel(e.target.value as Lexeme['level'])}>{levels.map(l=><option key={l}>{l}</option>)}</select></label>
  </div>{preview.report.map((r,i)=><small key={i}>{r}<br/></small>)}<button className="primary" disabled={busy||!mapping.arabic||!mapping.spanish||mapping.arabic===mapping.spanish} onClick={()=>void commit()}>Importar {preview.rows.length} notas</button></>}
  {(busy||message)&&<p role="status">{busy?'Procesando…':message}</p>}
 </Dialog>
}
export function NewDialog({data,onClose}:{data:Data;onClose:()=>void}) {
 const [message,setMessage]=useState('')
 return <Dialog title="Nueva tarjeta" onClose={onClose}><form className="stack" onSubmit={async e=>{
  e.preventDefault();const values=new FormData(e.currentTarget)
  const item:Lexeme={id:crypto.randomUUID(),arabic:String(values.get('arabic')).trim(),spanish:String(values.get('spanish')).trim(),latin:String(values.get('latin')).trim(),note:String(values.get('note')).trim(),variant:values.get('variant') as Lexeme['variant'],level:values.get('level') as Lexeme['level'],category:'Personal',unit:'deck:'+(String(values.get('deck')).trim()||'Personal')}
  if(!item.arabic||!item.spanish){setMessage('Completa los campos de árabe y español.');return}
  if(data.items.some(x=>duplicateKey(x)===duplicateKey(item))){setMessage('Ya existe una tarjeta igual.');return}
  await db.transaction('rw',db.custom,db.cards,async()=>{await db.custom.add(item);await addCard(item.id)});onClose()
 }}>
  <div className="settingsForm"><label className="field">Árabe<input name="arabic" dir="rtl" required/></label><label className="field">Español<input name="spanish" required/></label><label className="field">Transliteración<input name="latin"/></label><label className="field">Mazo<input name="deck" placeholder="Personal" list="known-decks"/><datalist id="known-decks">{[...new Set(data.items.filter(i=>i.unit.startsWith('deck:')).map(i=>i.unit.slice(5)))].map(d=><option key={d} value={d}/>)}</datalist></label>
  <label className="field">Variante<select name="variant"><option>Levantino</option><option>Fusha</option><option>Compartida</option></select></label><label className="field">Nivel<select name="level">{levels.map(l=><option key={l}>{l}</option>)}</select></label></div>
  <label className="field">Nota<textarea name="note"/></label>{message&&<p role="status">{message}</p>}<button className="primary">Crear tarjeta</button>
 </form></Dialog>
}
export function Resources({onClose}:{onClose:()=>void}) {
 const [sources,setSources]=useState<{id:string;title:string;author:string;license:string;licenseUrl:string;variant:string}[]>([])
 const [error,setError]=useState(false)
 useEffect(()=>{fetch('./sources.json').then(r=>r.json()).then(setSources).catch(()=>setError(true))},[])
 return <Dialog title="Fuentes y licencias" onClose={onClose}><p>Las fichas de iniciación son contenido original pendiente de revisión lingüística independiente. Grabaciones de Wikimedia Commons y Lingua Libre, distribuidas sin edición.</p>{error&&<p role="status">El registro de fuentes no está disponible.</p>}<div className="stack">{sources.map(s=><div className="listRow source" key={s.id}><span><strong>{s.variant}</strong><small>{s.author}</small></span><a href={'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(s.title)} target="_blank" rel="noreferrer">Grabación</a><a href={s.licenseUrl} target="_blank" rel="noreferrer">{s.license}</a></div>)}</div></Dialog>
}
export function PassivePlayer({items,settings,onClose}:{items:Lexeme[];settings:Settings;onClose:()=>void}) {
 const sources=items.filter(x=>x.media?.audio),[index,setIndex]=useState(0),[running,setRunning]=useState(false),[caption,setCaption]=useState(true),[translation,setTranslation]=useState(false),[delay,setDelay]=useState(2),[rate,setRate]=useState(1),[repetitions,setRepetitions]=useState(1)
 const [message,setMessage]=useState('')
 const current=sources[index]
 useEffect(()=>{
  if(!running||!current)return
  let alive=true,timer:number|undefined
  const step=async()=>{
   for(let i=0;i<repetitions&&alive;i++){const ok=await play(current,rate);if(!ok&&alive){setMessage('No se pudo reproducir este audio.');setRunning(false);return}}
   if(alive)timer=window.setTimeout(()=>{if(index+1>=sources.length){setRunning(false);setIndex(0)}else setIndex(index+1)},delay*1000)
  }
  void step()
  return()=>{alive=false;clearTimeout(timer);stopAudio()}
 },[running,current?.id,index,rate,delay,repetitions,sources.length])
 return <Dialog title="Escucha continua" onClose={onClose}><div className="reviewBox passive"><Headphones size={28}/>{caption&&current&&<Arabic className="bigArabic">{current.arabic}</Arabic>}{translation&&current&&<strong>{current.spanish}</strong>}<span>{sources.length?index+1:0} / {sources.length}</span></div>
  <div className="settingsForm"><label className="field">Velocidad<select value={rate} onChange={e=>setRate(+e.target.value)}><option value=".7">0,7×</option><option value="1">1×</option><option value="1.2">1,2×</option></select></label><label className="field">Pausa (segundos)<input type="number" min="1" max="15" value={delay} onChange={e=>setDelay(Math.max(1,Math.min(15,+e.target.value)))}/></label><label className="field">Repeticiones<select value={repetitions} onChange={e=>setRepetitions(+e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label></div>
  <div className="switches"><label><input type="checkbox" checked={caption} onChange={e=>setCaption(e.target.checked)}/> Mostrar subtítulos</label><label><input type="checkbox" checked={translation} onChange={e=>setTranslation(e.target.checked)}/> Mostrar traducción</label></div>
  {message&&<p role="status">{message}</p>}<button className="primary" disabled={!current||settings.muted} onClick={()=>{setMessage('');setRunning(x=>!x)}}>{running?'Pausar':'Reproducir'}</button>
 </Dialog>
}

export function Downloads({data,onClose,onDownload}:{data:Data;onClose:()=>void;onDownload:(id:string)=>Promise<void>}) {
 const [message,setMessage]=useState(''),[busy,setBusy]=useState('')
 return <Dialog title="Descargas sin conexión" onClose={onClose}><p>Guarda el acceso a una unidad y sus grabaciones disponibles en este dispositivo.</p><div className="stack">{units.map(u=><div className="listRow" key={u.id}><strong>{u.title}</strong><button className="chip" disabled={!!busy} onClick={async()=>{setBusy(u.id);try{if(data.downloads.has(u.id)){await db.downloads.delete(u.id);setMessage('Unidad quitada de la lista.')}else{await onDownload(u.id);setMessage('Descarga verificada.')}}catch(e){setMessage((e as Error).message)}finally{setBusy('')}}}>{data.downloads.has(u.id)?'Quitar':busy===u.id?'Descargando…':'Descargar'}</button></div>)}</div>{message&&<p role="status">{message}</p>}</Dialog>
}
