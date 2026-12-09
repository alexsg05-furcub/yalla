import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Plus } from 'lucide-react'
import { addCard, db } from './store'
import { Arabic, AudioTools, Dialog } from './ui'
import type { Data } from './Sections'

interface Token {text:string; gloss:string; item?:string}
interface Scene {tokens:Token[];translation:string;question:string;options:[string,string];correct:number;ref:string}
export const readings:Record<string,{title:string;scenes:Scene[]}> = {
 lectura:{title:'Un libro en casa',scenes:[
  {tokens:[{text:'هَذَا',gloss:'Este. Demostrativo masculino.'},{text:'بَيْتِي.',gloss:'Mi casa. La terminación ـي significa «mi».',item:'house'}],translation:'Esta es mi casa.',question:'¿De quién es la casa?',options:['De quien habla','De quien escucha'],correct:0,ref:'house'},
  {tokens:[{text:'فِي',gloss:'En. Preposición de lugar.'},{text:'بَيْتِي',gloss:'En esta frase, «mi casa».',item:'house'},{text:'كِتَابٌ.',gloss:'Un libro. La terminación ـٌ aparece en escritura vocalizada.',item:'book'}],translation:'En mi casa hay un libro.',question:'¿Qué hay en la casa?',options:['Una puerta','Un libro'],correct:1,ref:'book'}
 ]},
 cafe:{title:'El pedido de Rima',scenes:[
  {tokens:[{text:'رِيمَا:',gloss:'Rima, nombre propio.'},{text:'مَرْحَبَا،',gloss:'Hola.',item:'hello'},{text:'بِدِّي',gloss:'Quiero.',item:'want'},{text:'قَهْوِة.',gloss:'Café.',item:'coffee'}],translation:'Rima dice «Hola, quiero un café».',question:'¿Qué pide Rima?',options:['Un café','Un té'],correct:0,ref:'coffee'},
  {tokens:[{text:'شُكْرًا،',gloss:'Gracias.',item:'thanks'},{text:'الْحِسَاب،',gloss:'La cuenta.',item:'bill'},{text:'لَو',gloss:'Si. Parte de una expresión de cortesía.',item:'please'},{text:'سَمَحْت.',gloss:'Por favor, con لو; dirigido a un hombre.',item:'please'}],translation:'Gracias, la cuenta, por favor.',question:'¿Qué solicita al final?',options:['Otro café','La cuenta'],correct:1,ref:'bill'}
 ]}
}
export function Reading({unit,data,onClose}:{unit:string;data:Data;onClose:()=>void}) {
 const story=readings[unit]
 const [index,setIndex]=useState(0),[selected,select]=useState<Token>(),[answer,setAnswer]=useState<number|null>(null),[show,setShow]=useState(false),[saved,setSaved]=useState(false)
 const scene=story.scenes[index]
 const item=data.items.find(x=>x.id===selected?.item)
 const move=(step:number)=>{setIndex(i=>i+step);select(undefined);setAnswer(null);setShow(false);setSaved(false)}
 const check=async(i:number)=>{
  if(answer!==null)return
  setAnswer(i)
  await db.attempts.add({itemId:scene.ref,exerciseId:'story:'+scene.ref,at:Date.now(),correct:i===scene.correct,skill:'Lectura',seconds:0})
 }
 return <Dialog title={story.title} onClose={onClose}>
  <div className="panelHeading"><span className="variant"><BookOpen size={13}/> {unit==='lectura'?'Fusha':'Levantino'}</span><small>{index+1}/{story.scenes.length}</small></div>
  <div className="storyText" dir="rtl" lang="ar">{scene.tokens.map((token,i)=><button key={i} className={token===selected?'chosen':''} onClick={()=>{select(token);setSaved(false)}}><Arabic>{token.text}</Arabic></button>)}</div>
  {selected&&<div className="storyGloss" role="status"><p>{selected.gloss}</p>{item&&<><small>{item.latin}</small><div className="chiprow">{item.media?.audio&&<AudioTools item={item} settings={data.settings}/>}<button className="chip" disabled={saved||data.cards.some(c=>c.itemId===item.id&&c.track==='recognition')} onClick={async()=>{await addCard(item.id);setSaved(true)}}>{saved?<Check size={14}/>:<Plus size={14}/>} Añadir al repaso</button></div></>}</div>}
  <strong>{scene.question}</strong>
  <div className="choiceGrid">{scene.options.map((option,i)=><button className={'choice '+(answer===null?'':i===scene.correct?'correct':i===answer?'incorrect':'')} key={option} disabled={answer!==null} onClick={()=>void check(i)}>{option}</button>)}</div>
  <div className="panelHeading">
   <button className="bare" onClick={()=>setShow(x=>!x)}>{show?'Ocultar traducción':'Ver traducción'}</button>
   <div className="inline"><button className="icon" aria-label="Escena anterior" disabled={index===0} onClick={()=>move(-1)}><ArrowLeft size={17}/></button>{index+1<story.scenes.length?<button className="icon" aria-label="Escena siguiente" onClick={()=>move(1)}><ArrowRight size={17}/></button>:<button className="secondary" onClick={onClose}>Terminar</button>}</div>
  </div>
  {show&&<p>{scene.translation}</p>}
 </Dialog>
}
