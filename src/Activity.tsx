import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, Eye, EyeOff, Headphones, Lightbulb, MessageCircle, Sparkles } from 'lucide-react'
import { Arabic, ArabicInput, AudioTools, Recorder, Writing } from './ui'
import { dialogues, units, type Lexeme } from './content'
import { canPlay, resolveAsset } from './audio'
import { type Activity, getChoices, grade, kinds } from './engine'
import { db, rateCard, type Settings, type Flashcard } from './store'
import { Rating } from 'ts-fsrs'

export const ratings = [[Rating.Again,'Repetir'],[Rating.Hard,'Difícil'],[Rating.Good,'Bien'],[Rating.Easy,'Fácil']] as const
export function RatingButtons({onRate}:{onRate:(rating:typeof ratings[number][0])=>void}) {
 return <div className="ratings">{ratings.map(([key,label])=><button key={key} className={'rating rate'+key} onClick={()=>onRate(key)}>{label}</button>)}</div>
}
function AssetImage({source}:{source?:string}) {
 const [url,setUrl]=useState<string>()
 useEffect(()=>{let valid=true;let current:string|undefined;void resolveAsset(source).then(resolved=>{current=resolved;if(valid)setUrl(resolved);else if(resolved?.startsWith('blob:'))URL.revokeObjectURL(resolved)});return()=>{valid=false;if(current?.startsWith('blob:'))URL.revokeObjectURL(current)}},[source])
 return url?<img className="exerciseImage" src={url} alt="Imagen del ejercicio" loading="lazy"/>:null
}
export function ActivityCard({activity,settings,pool,active,favorite,card,cardIndex,total,onFavorite,onNext}:{activity:Activity;settings:Settings;pool:Lexeme[];active:boolean;favorite:boolean;card?:Flashcard;cardIndex:number;total:number;onFavorite:()=>void;onNext:()=>void}) {
 const {item,kind,track}=activity
 const data=kinds[kind]
 const [revealed,setRevealed]=useState(false),[showLatin,setShowLatin]=useState(false),[answer,setAnswer]=useState(''),[result,setResult]=useState<boolean|null>(null),[rated,setRated]=useState(false)
 const [tokens,setTokens]=useState<number[]>([]),[turn,setTurn]=useState(0),[dialogueMessage,setDialogueMessage]=useState(''),[info,setInfo]=useState(false)
 const [audioReady,setAudioReady]=useState(()=>canPlay(item)),[busy,setBusy]=useState(false)
 const start=useRef(Date.now())
 const saved=useRef(false)
 useEffect(()=>{if(active)start.current=Date.now()},[active])
 useEffect(()=>{const synth=window.speechSynthesis;const update=()=>setAudioReady(canPlay(item));synth?.addEventListener('voiceschanged',update);return()=>synth?.removeEventListener('voiceschanged',update)},[item])
 const listening=(kind==='listen'||kind==='dictation'||(kind==='flash'&&track==='listening'))&&audioReady
 const reverse=kind==='reverse'||(kind==='flash'&&track==='production')
 const flash=kind==='flash'
 const choices=(kind==='choice'||kind==='reading'||kind==='visual'||(kind==='listen'&&audioReady))
 const typing=kind==='reverse'||kind==='cloze'||(kind==='dictation'&&audioReady)
 const canTranslit=settings.translit==='always'||(settings.translit==='ask'&&showLatin)
 const unit=units.find(u=>u.id===item.unit)?.title??item.unit.replace('deck:','')
 const words=item.arabic.trim().split(/\s+/), mixed=[...words.keys()].reverse()
 const branch=dialogues[item.unit],prompt=branch?.[turn]
 const record=async(correct:boolean|null)=>{
  if(saved.current)return
  saved.current=true
  try{
   await db.attempts.add({itemId:item.id,exerciseId:activity.id,skill:data.skill,at:Date.now(),correct,seconds:Math.max(1,Math.min(90,Math.round((Date.now()-start.current)/1000)))})
   if(settings.vibration)navigator.vibrate?.(correct===false?[30,30,30]:25)
  }catch(error){saved.current=false;throw error}
 }
 const check=async(value:string)=>{
  if(busy||result!==null)return
  setAnswer(value)
  const target=kind==='cloze'?words.at(-1)!:item.arabic
  const correct=choices?(value===(kind==='visual'?item.arabic:item.spanish)):grade(value,{...item,arabic:target,alternatives:kind==='cloze'?undefined:item.alternatives})
  setResult(correct);setRevealed(true);await record(correct)
 }
 const rate=async(rating:typeof ratings[number][0])=>{
  if(busy||rated)return
  setBusy(true)
  try{await rateCard(item.id,track??'recognition',rating,settings.retention);await record(null);setRated(true)}finally{setBusy(false)}
 }
 const selectReply=async(index:number)=>{
  if(!prompt)return
  if(index!==prompt.correct){setDialogueMessage('Prueba una respuesta que encaje con la pregunta.');await record(false);return}
  setDialogueMessage(prompt.reaction)
  if(turn+1>=branch.length){setResult(true);await record(true)}else setTurn(turn+1)
 }
 const tokenAdd=(index:number)=>setTokens(current=>current.includes(index)?current:[...current,index])
 const done=async()=>{await record(null);setResult(true)}
 const useFallback=(kind==='listen'||kind==='dictation'||track==='listening')&&!audioReady
 const main = useFallback ? item.arabic : choices&&kind==='visual' ? '' : listening&&!revealed ? '' : reverse&&!revealed ? item.spanish : kind==='cloze' ? words.slice(0,-1).join(' ')+' …' : kind==='dialogue' ? prompt?.prompt : kind==='sentence'&&!revealed ? item.spanish : item.arabic
 return <article className={'activity '+(flash?'flashActivity':'compactActivity')} aria-label={data.name}>
  <div className="stageHeader"><div><span className="breadcrumbs">{unit} <span>/</span> {item.level}</span><h1>{data.name}</h1></div><span className="counter">{String(cardIndex+1).padStart(2,'0')} <span>/</span> {String(total).padStart(2,'0')}</span></div>
  <div className="studyCard">
   <div className={'hero '+((kind==='write'||kind==='speak')?'shortHero':'')+(listening?' listenHero':'')}>
    <div className="heroArch archOne"/><div className="heroArch archTwo"/><div className="heroArch archThree"/>
    <div className="heroTop"><span className="variant"><i/>{item.variant}</span><button className={'bookmark '+(favorite?'saved':'')} aria-label={favorite?'Quitar de favoritos':'Guardar en favoritos'} aria-pressed={favorite} onClick={onFavorite}><Bookmark size={19}/></button></div>
    <div className="heroCenter">
     {kind==='visual'&&<AssetImage source={item.media?.image}/>}
     {listening&&!revealed&&<Headphones className="listenGlyph" size={53} strokeWidth={1.4}/>}
     {main&&((reverse||kind==='sentence')&&!revealed?<strong className="spanishPrompt">{main}</strong>:<Arabic className={'heroArabic '+(main.length>16?'lengthy':'')}>{main}</Arabic>)}
     {canTranslit&&(!listening||revealed)&&!reverse&&['flash','choice','speak','write','reading'].includes(kind)&&item.latin&&<span className="translit">{item.latin}</span>}
    </div>
    <div className="heroBottom">
      {(flash||listening||kind==='speak'||revealed)&&(!reverse||revealed)&&<AudioTools item={item} settings={settings} active={active} hiddenReference={listening&&!revealed}/>}
      {settings.translit==='ask'&&!listening&&item.latin&&<button className="bare heroText" onClick={()=>setShowLatin(x=>!x)}>{showLatin?<EyeOff size={15}/>:<Eye size={15}/>} {showLatin?'Ocultar lectura':'Mostrar lectura'}</button>}
    </div>
   </div>
   <div className="activityBody">
    {flash&&<>
     {!revealed?<><p className="instruction">{listening?'Escucha e intenta recordar qué significa.':reverse?'Intenta decirlo en árabe.':data.instruction}</p><button className="primary reveal" onClick={()=>setRevealed(true)}><Eye size={19}/> Mostrar respuesta</button></>:<>
      <div className="answer" aria-live="polite">{reverse?<Arabic>{item.arabic}</Arabic>:item.spanish}</div>
      {item.note&&<p className="answerNote">{item.note}</p>}
      {item.example&&<p className="example"><Arabic>{item.example.arabic}</Arabic> <span>· {item.example.spanish}</span></p>}
      {!rated&&!card?.suspended?<RatingButtons onRate={r=>void rate(r)}/>:<button className="primary reveal" onClick={onNext}><Check size={17}/> {rated?'Repaso guardado':'Tarjeta suspendida'} <ArrowRight size={16}/></button>}
     </>}
    </>}
    {!flash&&<>
     <p className="instruction">{useFallback?'Sin audio disponible. Lee la ficha y comprueba el significado.':data.instruction}</p>
     {useFallback&&<button className="primary reveal" onClick={()=>{setRevealed(true);void record(null)}}>{revealed?item.spanish:'Mostrar significado'}</button>}
     {choices&&!useFallback&&<div className="choiceGrid">{getChoices(item,pool,kind==='visual').map(value=><button key={value} disabled={result!==null} className={'choice '+(revealed&&value===(kind==='visual'?item.arabic:item.spanish)?'correct':result===false&&answer===value?'incorrect':'')} onClick={()=>void check(value)}>{kind==='visual'?<Arabic>{value}</Arabic>:value}</button>)}</div>}
     {typing&&!useFallback&&<><ArabicInput value={answer} onChange={setAnswer} onCheck={()=>void check(answer)}/><button className="primary reveal" disabled={!answer.trim()||result!==null} onClick={()=>void check(answer)}>Comprobar</button></>}
     {kind==='sentence'&&<><div className="wordRow" dir="rtl" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const index=Number(e.dataTransfer.getData('text/plain'));if(mixed.includes(index))tokenAdd(index)}}>{tokens.map(i=><button className="chip" key={i} onClick={()=>setTokens(old=>old.filter(n=>n!==i))}><Arabic>{words[i]}</Arabic></button>)}</div><div className="wordBank" dir="rtl">{mixed.filter(i=>!tokens.includes(i)).map(i=><button draggable className="chip" key={i} onDragStart={e=>e.dataTransfer.setData('text/plain',String(i))} onClick={()=>tokenAdd(i)}><Arabic>{words[i]}</Arabic></button>)}</div><button className="primary reveal" disabled={tokens.length!==words.length||result!==null} onClick={()=>void check(tokens.map(i=>words[i]).join(' '))}>Comprobar</button></>}
     {kind==='write'&&<Writing letter={item.arabic} onDone={()=>void done()}/>}
     {kind==='speak'&&<Recorder item={item} active={active} onDone={()=>void done()}/>}
     {kind==='dialogue'&&prompt&&<><div className="choiceGrid">{prompt.options.map((option,i)=><button className="choice" disabled={result===true} key={option} onClick={()=>void selectReply(i)}><Arabic>{option}</Arabic></button>)}</div>{dialogueMessage&&<p role="status">{dialogueMessage}</p>}</>}
     {result!==null&&<div role="status" className={result?'feedback correct':'feedback incorrect'}>{result?'¡Bien hecho!':<>Respuesta esperada: {kind==='choice'||kind==='reading'||kind==='listen'?item.spanish:<Arabic>{kind==='cloze'?words.at(-1):item.arabic}</Arabic>}</>} <button className="icon" aria-label="Actividad siguiente" onClick={onNext}><ArrowRight size={18}/></button></div>}
    </>}
   </div>
  </div>
  <div className="studyFooter"><button className="bare" onClick={()=>setInfo(x=>!x)} aria-expanded={info}><Lightbulb size={16}/> {info?'Ocultar contexto':'Ver contexto'}</button><span><Sparkles size={14}/> {data.skill}</span></div>
  {info&&<div className="contextNote"><MessageCircle size={16}/><p>{!revealed&&listening?'La transcripción aparece al comprobar la respuesta.':item.note??item.example?.spanish??('Variante: '+item.variant+'. Unidad: '+unit+'.')}</p></div>}
 </article>
}
