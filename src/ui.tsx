import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X, Volume2, Snail, Pause, Mic, Square, Play, Save, Trash2, Undo2, Keyboard, Repeat } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { play, playRecording, stopAudio } from './audio'
import { alphabet, type Lexeme } from './content'
import { db, type Settings } from './store'

export function Arabic({children,className=''}:{children:ReactNode;className?:string}) {
 return <bdi dir="rtl" lang="ar" className={'arabic '+className}>{children}</bdi>
}
export function Dialog({title,children,onClose,explicitClose=false}:{title:string;children:ReactNode;onClose:()=>void;explicitClose?:boolean}) {
 const ref=useRef<HTMLDialogElement>(null), id=useId()
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close()},[])
 return <dialog ref={ref} onCancel={e=>{if(explicitClose)e.preventDefault();else onClose()}} aria-labelledby={id} onClick={e=>{if(!explicitClose&&e.target===e.currentTarget)onClose()}}>
  <div className="dialogInner"><div className="panelHeading"><h2 id={id}>{title}</h2><button className="icon" aria-label="Cerrar" onClick={onClose}><X size={19}/></button></div>{children}</div>
 </dialog>
}
export function AudioTools({item,settings,active=true,hiddenReference=false,expanded=false}:{item:Lexeme;settings:Settings;active?:boolean;hiddenReference?:boolean;expanded?:boolean}) {
 const [status,setStatus]=useState(''),[playing,setPlaying]=useState(false),[volume,setVolume]=useState(1),[loop,setLoop]=useState(false)
 const request=useRef(0)
 const launch=async(rate=1)=>{
  const ticket=++request.current
  if(settings.muted){setStatus('Audio silenciado en Ajustes.');return}
  setStatus('');setPlaying(true)
  const ok=await play(item,rate,volume,loop)
  if(ticket!==request.current)return
  if(!ok)setStatus('No hay audio disponible para esta ficha.')
  if(!loop||!ok)setPlaying(false)
 }
 useEffect(()=>{
  if(active&&settings.autoplay&&!settings.muted)void launch()
  if(!active){request.current++;setPlaying(false)}
  return()=>{request.current++}
 },[active,item.id,settings.autoplay,settings.muted])
 const caption=item.audioLabel??(item.media?.audio?'Audio importado':item.variant==='Fusha'?'Voz sintética local si está disponible':'')
 return <div className="audioBlock">
  <div className="audioControls"><button className="audioMain" aria-label={playing?'Pausar pronunciación':'Escuchar pronunciación'} onClick={()=>{if(playing){request.current++;stopAudio();setPlaying(false)}else void launch()}}>{playing?<Pause size={21}/>:<Volume2 size={21}/>}</button><button className="audioSlow" aria-label="Reproducir despacio" title="Reproducir despacio" onClick={()=>void launch(.7)}><Snail size={18}/></button>
  {expanded&&<><button className={'icon '+(loop?'chosen':'')} aria-pressed={loop} aria-label="Repetir audio en bucle" onClick={()=>{if(playing){stopAudio();setPlaying(false)}setLoop(x=>!x)}}><Repeat size={17}/></button><input type="range" aria-label="Volumen" min="0" max="1" step=".1" value={volume} onChange={e=>setVolume(+e.target.value)}/></>}
  </div>{status&&<small className="audioNotice" role="status">{status}</small>}{expanded&&!hiddenReference&&caption&&<small>{caption}</small>}
 </div>
}
const keyboard='ابتثجحخدذرزسشصضطظعغفقكلمنهويىةأإآءؤئًٌٍَُِّْ٠١٢٣٤٥٦٧٨٩'
export function ArabicInput({value,onChange,onCheck}:{value:string;onChange:(value:string)=>void;onCheck:()=>void}) {
 const [show,setShow]=useState(false),ref=useRef<HTMLInputElement>(null)
 const insert=(text:string)=>{
  const field=ref.current,start=field?.selectionStart??value.length,end=field?.selectionEnd??start
  onChange(value.slice(0,start)+text+value.slice(end))
  requestAnimationFrame(()=>{field?.focus();field?.setSelectionRange(start+text.length,start+text.length)})
 }
 return <div className="typing">
  <div className="inline"><input ref={ref} dir="rtl" lang="ar" value={value} onChange={e=>onChange(e.target.value)} aria-label="Respuesta en árabe" onKeyDown={e=>{if(e.key==='Enter'&&value.trim())onCheck()}}/><button className="icon" aria-label="Teclado árabe" aria-expanded={show} onClick={()=>setShow(x=>!x)}><Keyboard size={20}/></button></div>
  {show&&<div className="arabicKeyboard" dir="rtl">{Array.from(keyboard).map(k=><button key={k} type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>insert(k)}><Arabic>{k}</Arabic></button>)}<button onClick={()=>insert(' ')}>Espacio</button><button onClick={()=>{const f=ref.current,s=f?.selectionStart??value.length,e=f?.selectionEnd??s;onChange(value.slice(0,s===e?Math.max(0,s-1):s)+value.slice(e))}}>⌫</button></div>}
 </div>
}
type Point=[number,number]
export function Writing({letter,onDone}:{letter:string;onDone:()=>void}) {
 const form=alphabet.find(a=>a.letter===letter),canvas=useRef<HTMLCanvasElement>(null)
 const [guide,setGuide]=useState(true),[sample,setSample]=useState(letter),[strokes,setStrokes]=useState<Point[][]>([])
 const current=useRef<Point[]|null>(null)
 const draw=(all:Point[][])=>{
  const el=canvas.current,ctx=el?.getContext('2d');if(!ctx||!el)return
  ctx.clearRect(0,0,el.width,el.height);ctx.strokeStyle='#5de1ac';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round'
  for(const points of all){ctx.beginPath();ctx.moveTo(...points[0]);if(points.length===1)ctx.lineTo(points[0][0]+.1,points[0][1]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.stroke()}
 }
 const point=(e:React.PointerEvent<HTMLCanvasElement>):Point=>{const r=e.currentTarget.getBoundingClientRect();return [(e.clientX-r.left)*500/r.width,(e.clientY-r.top)*155/r.height]}
 useEffect(()=>draw(strokes),[strokes])
 return <div className="writing">
  <div className="trace">{guide&&<Arabic className="traceGhost">{sample}</Arabic>}<canvas aria-label={'Lienzo para practicar '+letter} width="500" height="155" ref={canvas}
  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);current.current=[point(e)];draw([...strokes,current.current])}}
  onPointerMove={e=>{if(current.current){current.current.push(point(e));draw([...strokes,current.current])}}}
  onPointerCancel={()=>{current.current=null;draw(strokes)}} onPointerUp={()=>{if(current.current)setStrokes([...strokes,current.current]);current.current=null}}/></div>
  <div className="chiprow">{form&&[[letter,'Aislada'],[form.initial,'Inicial'],[form.middle,'Media'],[form.final,'Final']].filter(([v])=>v!=='—').map(([v,n])=><button className={'chip '+(sample===v?'chosen':'')} key={n} onClick={()=>{setSample(v);setStrokes([])}}>{n} <Arabic>{v}</Arabic></button>)}</div>
  <div className="inline"><button className="secondary" onClick={()=>setGuide(x=>!x)}>{guide?'Ocultar guía':'Mostrar guía'}</button><button className="icon" aria-label="Deshacer trazo" onClick={()=>setStrokes(s=>s.slice(0,-1))}><Undo2 size={17}/></button><button className="primary small" disabled={!strokes.length} onClick={onDone}>Guardar práctica</button></div>
 </div>
}
export function Recorder({item,active,onDone}:{item:Lexeme;active:boolean;onDone:()=>void}) {
 const recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),session=useRef(0),analysis=useRef<AudioContext|null>(null),frame=useRef(0),wave=useRef<HTMLCanvasElement>(null)
 const [blob,setBlob]=useState<Blob>(),[recording,setRecording]=useState(false),[message,setMessage]=useState('')
 const saved=useLiveQuery(()=>db.recordings.where('itemId').equals(item.id).toArray(),[item.id],[])
 const release=()=>{cancelAnimationFrame(frame.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;void analysis.current?.close();analysis.current=null}
 const stop=()=>{if(recorder.current?.state==='recording')recorder.current.stop();release();setRecording(false)}
 useEffect(()=>{if(!active){session.current++;stop()}return()=>{session.current++;release()}},[active])
 const begin=async()=>{
  stopAudio();setMessage('')
  const key=++session.current
  try{
   const tracks=await navigator.mediaDevices.getUserMedia({audio:true})
   if(key!==session.current){tracks.getTracks().forEach(t=>t.stop());return}
   stream.current=tracks
   const rec=new MediaRecorder(tracks),parts:Blob[]=[]
   recorder.current=rec;rec.ondataavailable=e=>parts.push(e.data);rec.onstop=()=>{if(key===session.current&&parts.length)setBlob(new Blob(parts,{type:rec.mimeType}))}
   rec.start();setRecording(true)
   if(typeof AudioContext!=='undefined'){
    const ctx=new AudioContext();analysis.current=ctx
    const analyser=ctx.createAnalyser();ctx.createMediaStreamSource(tracks).connect(analyser);analyser.fftSize=256
    const values=new Uint8Array(analyser.fftSize)
    function render(){
     analyser.getByteTimeDomainData(values)
     const node=wave.current,pen=node?.getContext('2d')
     if(pen&&node){
      pen.clearRect(0,0,node.width,node.height);pen.strokeStyle='#5de1ac';pen.beginPath()
      values.forEach((value,i)=>pen.lineTo(i*node.width/values.length,value*node.height/256));pen.stroke()
     }
     frame.current=requestAnimationFrame(render)
    }
    render()
   }
  }catch{release();setRecording(false);setMessage('El micrófono no está disponible o el permiso está bloqueado.')}
 }
 return <div className="recorder">
  <canvas ref={wave} width="290" height="30" aria-label="Forma de onda de la grabación"/>
  <div className="inline"><button className="secondary" onClick={()=>recording?stop():void begin()}>{recording?<Square size={16}/>:<Mic size={16}/>} {recording?'Detener':'Grabar voz'}</button>
  {blob&&<><button className="icon" aria-label="Escuchar grabación" onClick={()=>void playRecording(blob).catch(()=>setMessage('No se pudo reproducir la grabación.'))}><Play size={17}/></button><button className="icon" aria-label="Guardar grabación" onClick={async()=>{await db.recordings.add({itemId:item.id,at:Date.now(),blob});setBlob(undefined);onDone();setMessage('Grabación guardada en este dispositivo.')}}><Save size={16}/></button></>}</div>
  {!!saved.length&&<div className="recordingList">{saved.slice(-3).map(r=><span className="inline" key={r.id}><button className="chip" onClick={()=>void playRecording(r.blob)}><Play size={12}/> {new Date(r.at).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'})}</button><button className="icon" aria-label="Eliminar grabación" onClick={()=>void db.recordings.delete(r.id!)}><Trash2 size={14}/></button></span>)}</div>}
  <small>{message||'Compara ambas grabaciones y evalúa tu pronunciación.'}</small>
 </div>
}
